const express = require('express');
const multer = require('multer');
const xlsx = require('xlsx');
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');


const app = express();
const port = 3000;

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(express.static('public'));

const upload = multer({ dest: 'uploads/' });

// Temporary in-memory store for bulk send jobs
const activeJobs = {};

// Helper: Get transporter
function getTransporter(credentials) {
    return nodemailer.createTransport({
        host: credentials.host,
        port: parseInt(credentials.port),
        secure: parseInt(credentials.port) === 465, // true for 465, false for other ports
        auth: {
            user: credentials.user,
            pass: credentials.pass
        }
    });
}

// Helper: Render template
function renderTemplate(template, row) {
    let rendered = template;
    for (const key in row) {
        if (row.hasOwnProperty(key)) {
            const regex = new RegExp(`{{${key}}}`, 'g');
            rendered = rendered.replace(regex, row[key] || '');
        }
    }
    return rendered;
}

// 1. Upload Contacts
app.post('/api/upload-contacts', upload.single('file'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    try {
        const workbook = xlsx.readFile(req.file.path);
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        
        // Parse rows as JSON
        const rows = xlsx.utils.sheet_to_json(sheet, { defval: '' });
        
        // Cleanup file
        fs.unlinkSync(req.file.path);
        
        res.json({ contacts: rows });
    } catch (err) {
        console.error('Error parsing file:', err);
        res.status(500).json({ error: 'Failed to parse file' });
    }
});

// 2. Test Connection
app.post('/api/test-connection', async (req, res) => {
    const { host, port, user, pass } = req.body;
    
    if (!host || !port || !user || !pass) {
        return res.status(400).json({ error: 'Missing SMTP credentials' });
    }

    try {
        const transporter = getTransporter({ host, port, user, pass });
        await transporter.verify();
        res.json({ success: true, message: 'Connection successful!' });
    } catch (err) {
        console.error('SMTP Test Error:', err);
        res.status(500).json({ error: err.message || 'Connection failed' });
    }
});

// 3. Send Test Email
app.post('/api/send-test', upload.array('attachments'), async (req, res) => {
    const { host, port, user, pass, fromName, subject, html, to, rowData } = req.body;
    const attachments = req.files || [];
    
    try {
        const transporter = getTransporter({ host, port, user, pass });
        
        // Render Subject and HTML with mock/first row data
        const row = typeof rowData === 'string' ? JSON.parse(rowData) : (rowData || {});
        const renderedSubject = renderTemplate(subject, row);
        const renderedHtml = renderTemplate(html, row);
        
        const mailOptions = {
            from: `"${fromName}" <${user}>`,
            to,
            subject: renderedSubject,
            html: renderedHtml,
            attachments: attachments.map(file => ({
                filename: file.originalname,
                path: file.path
            }))
        };
        
        const info = await transporter.sendMail(mailOptions);
        
        // Cleanup attachments
        attachments.forEach(file => fs.unlinkSync(file.path));
        
        res.json({ success: true, message: 'Test email sent successfully', info });
    } catch (err) {
        console.error('Test Email Error:', err);
        if (req.files) req.files.forEach(file => fs.unlinkSync(file.path));
        res.status(500).json({ error: err.message || 'Failed to send email' });
    }
});

// 4. Send Bulk (Start Job)
app.post('/api/send-bulk', upload.array('attachments'), (req, res) => {
    const { host, port, user, pass, fromName, subject, html, contacts, delay } = req.body;
    const attachments = req.files || [];
    
    let parsedContacts = [];
    try {
        parsedContacts = JSON.parse(contacts);
    } catch (err) {
        return res.status(400).json({ error: 'Invalid contacts format' });
    }
    
    if (!parsedContacts.length) {
        return res.status(400).json({ error: 'No contacts to send to' });
    }
    
    const jobId = Math.random().toString(36).substring(7);
    const delayMs = parseInt(delay || 1) * 1000;
    
    activeJobs[jobId] = {
        status: 'running',
        total: parsedContacts.length,
        sent: 0,
        failed: 0,
        remaining: parsedContacts.length,
        errors: [],
        clients: [] // SSE clients
    };
    
    res.json({ success: true, jobId });
    
    // Process in background
    (async () => {
        const transporter = getTransporter({ host, port, user, pass });
        const job = activeJobs[jobId];
        
        for (let i = 0; i < parsedContacts.length; i++) {
            if (job.status === 'stopped') break;
            
            const contact = parsedContacts[i];
            const email = contact.Email || contact.email;
            
            if (!email) {
                job.failed++;
                job.remaining--;
                job.errors.push({ email: 'Unknown', reason: 'No email field found' });
                broadcastProgress(jobId);
                continue;
            }
            
            try {
                const renderedSubject = renderTemplate(subject, contact);
                const renderedHtml = renderTemplate(html, contact);
                
                const mailOptions = {
                    from: `"${fromName}" <${user}>`,
                    to: email,
                    subject: renderedSubject,
                    html: renderedHtml,
                    attachments: attachments.map(file => ({
                        filename: file.originalname,
                        path: file.path
                    }))
                };
                
                await transporter.sendMail(mailOptions);
                job.sent++;
            } catch (err) {
                job.failed++;
                job.errors.push({ email, reason: err.message });
            }
            
            job.remaining--;
            broadcastProgress(jobId);
            
            if (i < parsedContacts.length - 1) {
                await new Promise(resolve => setTimeout(resolve, delayMs));
            }
        }
        
        job.status = 'completed';
        broadcastProgress(jobId);
        
        // Cleanup attachments after job is done
        attachments.forEach(file => {
            if (fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }
        });
        
    })();
});

// SSE endpoint for progress
app.get('/api/send-progress/:jobId', (req, res) => {
    const { jobId } = req.params;
    const job = activeJobs[jobId];
    
    if (!job) {
        return res.status(404).end();
    }
    
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    
    // Add this client
    job.clients.push(res);
    
    // Send initial state
    res.write(`data: ${JSON.stringify(getJobState(job))}\n\n`);
    
    req.on('close', () => {
        job.clients = job.clients.filter(client => client !== res);
    });
});

function getJobState(job) {
    return {
        status: job.status,
        total: job.total,
        sent: job.sent,
        failed: job.failed,
        remaining: job.remaining,
        errors: job.errors
    };
}

function broadcastProgress(jobId) {
    const job = activeJobs[jobId];
    if (!job) return;
    
    const data = `data: ${JSON.stringify(getJobState(job))}\n\n`;
    job.clients.forEach(client => client.write(data));
}

app.listen(port, () => {
    console.log(`Email Automator running at http://localhost:${port}`);
});
