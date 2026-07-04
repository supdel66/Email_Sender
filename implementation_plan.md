# Email Automator — Implementation Plan

A sleek, modern web application that lets you **bulk-send personalized HTML emails** by uploading a contact sheet, choosing an email template, and hitting send — all from your browser.

---

## Core Requirements

### 1. Contact Sheet Upload
- Upload a **CSV or Excel (.xlsx)** file containing at minimum `Name` and `Email` columns
- Auto-detect column headers and let the user map columns if names don't match exactly
- Preview the parsed contacts in a table before sending
- Validate emails and flag bad rows

### 2. HTML Email Template
- **Paste HTML code** directly into a built-in code editor (no file upload needed)
- Support **merge/placeholder fields** like `{{Name}}`, `{{Email}}`, or any custom column from the sheet
- Live preview of the rendered email with sample data from the first contact row

### 3. Sender Authentication (SMTP Login)
- User provides their SMTP credentials:
  - **SMTP Host** (e.g., `smtp.gmail.com`)
  - **SMTP Port** (465 / 587)
  - **Email address**
  - **App Password** (Gmail) or regular password
- Pre-filled presets for **Gmail** and **Outlook** (just pick from a dropdown)
- "Test Connection" button to verify credentials before sending

### 4. Bulk Email Sending
- Send the personalized HTML email to every valid contact in the sheet
- Configurable **delay between emails** (to avoid rate-limiting / spam flags)
- Real-time progress bar with sent / failed / remaining counts
- Email-level error reporting (which emails failed and why)
- Option to set a custom **Subject line** (also supports merge fields like `{{Name}}`)

### 5. Additional Features
- **CC / BCC** fields (optional)
- Custom **"From" display name**
- **Attachment support** (attach one or more files to every email)
- Send a **test email** to yourself before the full blast
- **Dark mode** UI by default with a toggle

---

## Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Frontend** | HTML + Vanilla CSS + JavaScript | Simple, fast, no framework overhead |
| **Backend** | Node.js + Express | Lightweight server for SMTP and file processing |
| **SMTP** | Nodemailer | Industry-standard Node.js email library |
| **File Parsing** | `xlsx` (SheetJS) | Parses both CSV and Excel files |
| **Template Engine** | Custom Handlebars-style `{{field}}` replacement | Simple, user-understandable syntax |

---

## Architecture

```
Email-Automator/
├── server.js                  # Express server + API routes
├── package.json
├── public/                    # Static frontend files
│   ├── index.html             # Main SPA page
│   ├── index.css              # Design system + all styles
│   └── app.js                 # Frontend logic
└── uploads/                   # Temp storage for uploaded files (gitignored)
```

### API Endpoints

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/api/upload-contacts` | Upload & parse CSV/XLSX → returns JSON rows |
| `POST` | `/api/upload-template` | Upload HTML template → returns content |
| `POST` | `/api/test-connection` | Verify SMTP credentials |
| `POST` | `/api/send-test` | Send a single test email |
| `POST` | `/api/send-bulk` | Start bulk send, returns progress via SSE |
| `GET`  | `/api/send-progress` | Server-Sent Events stream for real-time progress |

---

## UI Design

The app will be a **single-page, step-by-step wizard** with 4 steps:

### Step 1 — Upload Contacts
- Drag-and-drop zone for CSV/XLSX
- Parsed contacts displayed in a scrollable table
- Badge showing total valid / invalid contacts

### Step 2 — Email Template
- Drag-and-drop zone for HTML file upload
- Code editor panel (with syntax highlighting via inline JS)
- Live email preview panel (rendered in an iframe)
- Merge field chips showing available `{{fields}}` from the sheet

### Step 3 — Sender Settings
- Provider preset dropdown (Gmail / Outlook / Custom SMTP)
- SMTP host, port, email, password fields
- "From" display name field
- Subject line input with merge-field autocomplete
- CC/BCC fields
- File attachment upload
- **Test Connection** + **Send Test Email** buttons

### Step 4 — Review & Send
- Summary card: X contacts, template preview, sender info
- Delay-between-emails slider (0–10 seconds)
- **Send All** button with confirmation modal
- Real-time progress dashboard: animated progress bar, sent/failed/remaining counters
- Expandable error log for failed emails

### Design Aesthetic
- **Dark glassmorphism** theme with deep navy/charcoal background
- Vibrant **gradient accents** (electric blue → purple)
- Smooth step transitions and micro-animations
- Google Font: **Inter** for clean, modern typography
- Frosted glass cards with subtle backdrop blur
- Glowing hover effects on interactive elements

---

## User Review Required

> [!IMPORTANT]
> **Gmail Users**: Gmail requires an **App Password** (not your regular password) when 2FA is enabled. The UI will include a help link explaining how to generate one. This is a Google security requirement, not a limitation of the app.

> [!WARNING]
> **Rate Limits**: Gmail allows ~500 emails/day for personal accounts, ~2000/day for Google Workspace. The app will warn users about this but cannot bypass provider limits.

---

## Open Questions

> [!IMPORTANT]
> **Attachments**: Do you want to attach the **same file(s) to every email**, or do you need per-contact attachments (e.g., personalized PDFs)?

> [!IMPORTANT]
> **Reply-To**: Do you want to set a different reply-to address, or should replies go back to the sender email?

> [!IMPORTANT]
> **Logging/History**: Should the app save a log of sent campaigns (who received what, when), or is this purely a fire-and-forget tool?

---

## Verification Plan

### Automated Tests
- `node server.js` — verify the server starts without errors
- Upload a sample CSV and verify parsed output via `/api/upload-contacts`

### Manual Verification
- Upload a test CSV with 3–5 contacts
- Upload a sample HTML template with `{{Name}}` placeholders
- Configure Gmail SMTP with an App Password
- Send a test email and verify it arrives with correct personalization
- Run a small bulk send and verify progress tracking works
- Test error handling with an invalid email address in the list
