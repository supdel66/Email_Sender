# Email Automator

A sleek, modern single-page web application that lets you **bulk-send personalized HTML emails** by uploading a contact sheet, choosing an email template, and hitting send — all directly from your browser.

## Features

- **Contact Sheet Upload**: Upload `.csv` or `.xlsx` files and instantly preview parsed contacts. Automatically detects missing emails.
- **HTML Email Template**: Live code editor for HTML templates. Features real-time `{{MergeField}}` replacement for deep personalization (e.g., `{{Name}}`) with live preview using your sheet's data.
- **Secure SMTP Authentication**: Connect seamlessly using Gmail, Outlook, or custom SMTP configurations. Test connection support built-in.
- **Bulk Email Sending**: 
  - Adjustable delay controls to avoid rate limiting and spam filters.
  - Server-Sent Events (SSE) provide real-time dashboard tracking of sent, failed, and remaining emails.
  - Granular error logging.
- **Dark Glassmorphism UI**: Beautiful, premium interface featuring smooth radial gradients, backdrop blurs, and interactive micro-animations.

## Architecture & Tech Stack

- **Frontend**: HTML5, Vanilla CSS3 (Custom Design System), JavaScript (ES6)
- **Backend**: Node.js, Express
- **File Parsing**: `multer` (Uploads), `xlsx` (SheetJS)
- **SMTP Engine**: `nodemailer`

## Installation & Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/email-automator.git
   cd email-automator
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the server:**
   ```bash
   node server.js
   ```

4. **Open the app:**
   Navigate to `http://localhost:3000` in your web browser.

## How to Use

1. **Step 1 - Upload Contacts:** Drag and drop your `.csv` or `.xlsx` file. Ensure you have an `Email` column. 
2. **Step 2 - Template:** Paste your HTML template. Use the auto-generated merge tags (e.g. `{{Name}}`) in the code editor to customize each email.
3. **Step 3 - Settings:** Enter your SMTP credentials. (If using Gmail, generate an **App Password** from your Google Security settings). Add any desired attachments.
4. **Step 4 - Review & Send:** Adjust the delay slider (recommended 1-2 seconds), verify the recipient count, and hit "Start Sending" to track your real-time campaign progress.

## Disclaimer

Please ensure you comply with anti-spam regulations (like CAN-SPAM) and your email provider's sending limits when using this software. For example, standard Gmail accounts are typically limited to ~500 emails per day. 

## License

MIT
# Email_Sender
