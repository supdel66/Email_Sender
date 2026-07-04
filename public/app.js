let currentStep = 1;
let globalContacts = [];
let validContacts = [];
let templateHtml = '';

// --- Navigation & Steps ---
function goToStep(step) {
    document.querySelectorAll('.step-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.step').forEach(el => el.classList.remove('active'));
    
    document.getElementById(`step-${step}`).classList.add('active');
    
    for (let i = 1; i <= step; i++) {
        document.querySelector(`.step[data-step="${i}"]`).classList.add('active');
    }
    currentStep = step;
    
    if (step === 2) updateTemplatePreview();
    if (step === 4) updateSummary();
}

document.getElementById('btn-next-1').addEventListener('click', () => goToStep(2));
document.getElementById('btn-next-2').addEventListener('click', () => goToStep(3));
document.getElementById('btn-next-3').addEventListener('click', () => goToStep(4));

// --- Step 1: File Upload ---
const dropZone = document.getElementById('contacts-drop-zone');
const fileInput = document.getElementById('contacts-file');

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
        fileInput.files = e.dataTransfer.files;
        handleFileUpload();
    }
});
fileInput.addEventListener('change', handleFileUpload);

async function handleFileUpload() {
    if (!fileInput.files[0]) return;
    
    const formData = new FormData();
    formData.append('file', fileInput.files[0]);
    
    dropZone.innerHTML = '<p>Uploading & Parsing...</p>';
    
    try {
        const res = await fetch('/api/upload-contacts', { method: 'POST', body: formData });
        const data = await res.json();
        
        if (data.error) throw new Error(data.error);
        
        globalContacts = data.contacts;
        renderContactsTable();
        
        dropZone.style.display = 'none';
        document.getElementById('contacts-preview').style.display = 'block';
        document.getElementById('btn-next-1').disabled = false;
        
        generateMergeChips();
    } catch (err) {
        alert('Error uploading file: ' + err.message);
        dropZone.innerHTML = '<p>Error uploading. Try again.</p>';
    }
}

function renderContactsTable() {
    if (!globalContacts.length) return;
    
    const headers = Object.keys(globalContacts[0]);
    const headerRow = document.getElementById('contacts-header');
    headerRow.innerHTML = headers.map(h => `<th>${h}</th>`).join('');
    
    validContacts = globalContacts.filter(c => c.Email || c.email);
    
    const tbody = document.getElementById('contacts-body');
    tbody.innerHTML = globalContacts.slice(0, 100).map(row => {
        const isInvalid = !(row.Email || row.email);
        return `<tr style="${isInvalid ? 'opacity: 0.5; color: var(--danger-color)' : ''}">
            ${headers.map(h => `<td>${row[h] || ''}</td>`).join('')}
        </tr>`;
    }).join('');
    
    if (globalContacts.length > 100) {
        tbody.innerHTML += `<tr><td colspan="${headers.length}" class="text-center text-muted">...and ${globalContacts.length - 100} more rows</td></tr>`;
    }
    
    document.getElementById('valid-contacts-badge').textContent = `${validContacts.length} Valid Contacts`;
    
    const invalidCount = globalContacts.length - validContacts.length;
    const invalidBadge = document.getElementById('invalid-contacts-badge');
    if (invalidCount > 0) {
        invalidBadge.textContent = `${invalidCount} Invalid (No Email)`;
        invalidBadge.style.display = 'inline-block';
    } else {
        invalidBadge.style.display = 'none';
    }
}

// --- Step 2: Template ---
const editor = document.getElementById('html-editor');
const preview = document.getElementById('html-preview');

function generateMergeChips() {
    if (!globalContacts.length) return;
    const fields = Object.keys(globalContacts[0]);
    const container = document.getElementById('merge-fields');
    container.innerHTML = fields.map(f => `<span class="chip" onclick="insertField('{{${f}}}')">${f}</span>`).join('');
}

function insertField(field) {
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const text = editor.value;
    editor.value = text.substring(0, start) + field + text.substring(end);
    editor.focus();
    updateTemplatePreview();
}

function updateTemplatePreview() {
    let html = editor.value;
    if (globalContacts.length) {
        const row = validContacts[0] || globalContacts[0];
        for (const key in row) {
            html = html.replace(new RegExp(`{{${key}}}`, 'g'), row[key] || '');
        }
    }
    const doc = preview.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
}

editor.addEventListener('input', updateTemplatePreview);

// --- Step 3: Settings ---
document.getElementById('smtp-preset').addEventListener('change', (e) => {
    const host = document.getElementById('smtp-host');
    const port = document.getElementById('smtp-port');
    
    if (e.target.value === 'gmail') {
        host.value = 'smtp.gmail.com';
        port.value = '465';
    } else if (e.target.value === 'outlook') {
        host.value = 'smtp.office365.com';
        port.value = '587';
    } else {
        host.value = '';
        port.value = '465';
    }
});

function showAlert(elementId, msg, type) {
    const el = document.getElementById(elementId);
    el.textContent = msg;
    el.className = `alert mt-2 ${type}`;
    el.style.display = 'block';
    setTimeout(() => el.style.display = 'none', 5000);
}

document.getElementById('btn-test-conn').addEventListener('click', async () => {
    const btn = document.getElementById('btn-test-conn');
    btn.disabled = true;
    btn.textContent = 'Testing...';
    
    const payload = {
        host: document.getElementById('smtp-host').value,
        port: document.getElementById('smtp-port').value,
        user: document.getElementById('smtp-user').value,
        pass: document.getElementById('smtp-pass').value
    };
    
    try {
        const res = await fetch('/api/test-connection', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        
        if (data.success) {
            showAlert('test-conn-result', 'Connection successful!', 'success');
        } else {
            showAlert('test-conn-result', 'Error: ' + data.error, 'error');
        }
    } catch (err) {
        showAlert('test-conn-result', 'Network error', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Test Connection';
    }
});

document.getElementById('btn-send-test').addEventListener('click', async () => {
    const btn = document.getElementById('btn-send-test');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    
    const formData = new FormData();
    formData.append('host', document.getElementById('smtp-host').value);
    formData.append('port', document.getElementById('smtp-port').value);
    formData.append('user', document.getElementById('smtp-user').value);
    formData.append('pass', document.getElementById('smtp-pass').value);
    
    formData.append('fromName', document.getElementById('email-from-name').value);
    formData.append('subject', document.getElementById('email-subject').value);
    formData.append('html', document.getElementById('html-editor').value);
    formData.append('to', document.getElementById('test-email-to').value);
    
    // Provide a sample row to render test fields
    formData.append('rowData', JSON.stringify(validContacts[0] || {}));
    
    const attachments = document.getElementById('email-attachments').files;
    for (let i = 0; i < attachments.length; i++) {
        formData.append('attachments', attachments[i]);
    }
    
    try {
        const res = await fetch('/api/send-test', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        
        if (data.success) {
            showAlert('test-email-result', 'Test email sent!', 'success');
        } else {
            showAlert('test-email-result', 'Error: ' + data.error, 'error');
        }
    } catch (err) {
        showAlert('test-email-result', 'Network error', 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = 'Send Test';
    }
});

// --- Step 4: Review & Send ---
const delayInput = document.getElementById('email-delay');
delayInput.addEventListener('input', (e) => {
    document.getElementById('delay-value').textContent = e.target.value;
});

function updateSummary() {
    document.getElementById('summary-count').textContent = validContacts.length;
    document.getElementById('summary-from').textContent = `${document.getElementById('email-from-name').value} <${document.getElementById('smtp-user').value}>`;
    
    // Preview subject with first row
    let sub = document.getElementById('email-subject').value;
    if (validContacts.length) {
        for (const key in validContacts[0]) {
            sub = sub.replace(new RegExp(`{{${key}}}`, 'g'), validContacts[0][key] || '');
        }
    }
    document.getElementById('summary-subject').textContent = sub;
}

document.getElementById('btn-start-bulk').addEventListener('click', async () => {
    if (!confirm(`Are you sure you want to send emails to ${validContacts.length} recipients?`)) return;
    
    const btn = document.getElementById('btn-start-bulk');
    btn.disabled = true;
    document.getElementById('btn-back-4').disabled = true;
    
    document.getElementById('sending-dashboard').style.display = 'block';
    
    const formData = new FormData();
    formData.append('host', document.getElementById('smtp-host').value);
    formData.append('port', document.getElementById('smtp-port').value);
    formData.append('user', document.getElementById('smtp-user').value);
    formData.append('pass', document.getElementById('smtp-pass').value);
    
    formData.append('fromName', document.getElementById('email-from-name').value);
    formData.append('subject', document.getElementById('email-subject').value);
    formData.append('html', document.getElementById('html-editor').value);
    formData.append('delay', document.getElementById('email-delay').value);
    formData.append('contacts', JSON.stringify(validContacts));
    
    const attachments = document.getElementById('email-attachments').files;
    for (let i = 0; i < attachments.length; i++) {
        formData.append('attachments', attachments[i]);
    }
    
    try {
        const res = await fetch('/api/send-bulk', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        
        if (data.error) {
            alert('Error starting job: ' + data.error);
            btn.disabled = false;
            document.getElementById('btn-back-4').disabled = false;
            return;
        }
        
        // Start SSE listening
        listenToProgress(data.jobId);
    } catch (err) {
        alert('Network error starting job');
        btn.disabled = false;
        document.getElementById('btn-back-4').disabled = false;
    }
});

function listenToProgress(jobId) {
    const eventSource = new EventSource(`/api/send-progress/${jobId}`);
    
    eventSource.onmessage = function(e) {
        const data = JSON.parse(e.data);
        
        document.getElementById('stat-sent').textContent = data.sent;
        document.getElementById('stat-failed').textContent = data.failed;
        document.getElementById('stat-remaining').textContent = data.remaining;
        
        const percent = ((data.sent + data.failed) / data.total) * 100;
        document.getElementById('progress-bar').style.width = `${percent}%`;
        
        if (data.errors && data.errors.length > 0) {
            document.getElementById('error-log').style.display = 'block';
            const ul = document.getElementById('error-list');
            ul.innerHTML = data.errors.map(err => `<li><strong>${err.email}</strong>: ${err.reason}</li>`).join('');
        }
        
        if (data.status === 'completed' || data.status === 'stopped') {
            eventSource.close();
            document.getElementById('btn-start-bulk').textContent = '✅ Finished';
            document.getElementById('btn-back-4').disabled = false;
        }
    };
    
    eventSource.onerror = function() {
        console.error('SSE connection lost');
        eventSource.close();
    };
}
