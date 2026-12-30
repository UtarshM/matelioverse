// AWS Amplify gives its environment variables to the build only, not to the running server.
// This runs before each build there and saves the ones the server needs. Values are never printed.
import { writeFileSync } from 'fs';

const NAMES = ['SMTP_USER', 'SMTP_PASS', 'GMAIL_APP_PASSWORD', 'SALES_EMAIL', 'OTP_SECRET', 'REVIEW_EMAIL', 'REVIEW_OTP',
  // Admin and Hub panels
  'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PANEL_ADMIN_EMAIL', 'PANEL_HUB_EMAIL', 'PANEL_HUB_ID', 'SHEETS_WEBHOOK_URL', 'SHEETS_WEBHOOK_SECRET'];

if (process.env.AWS_APP_ID) {
  const set = NAMES.filter((n) => process.env[n]?.trim());
  // Next.js expands $NAME in this file, so a $ in a value is escaped
  const quote = (v) => {
    const q = ["'", '"', '`'].find((c) => !v.includes(c));
    if (!q) throw new Error('A setting contains all three kinds of quotation mark');
    return q + v.replace(/\$/g, '\\$') + q;
  };
  if (set.length) {
    writeFileSync('.env.production', set.map((n) => `${n}=${quote(process.env[n].trim())}\n`).join(''), { mode: 0o600 });
  }
  console.log('Server settings saved:', set.join(', ') || 'none');
}
