# Matelio Admin and Hub panels: setup

Two staff panels are part of the website:

| Panel | Address | Who |
| --- | --- | --- |
| Admin (head office) | `https://qk.matelioverse.com/admin` | Owner, operations, sales desk |
| Hub (dark store) | `https://qk.matelioverse.com/hub` | Staff at one hub |

Every order from the app is saved in three places: the database (both panels), an email to the
sales desk (and to the customer if they gave an email), and a row in a Google Sheet.

Setup takes about 30 minutes, in five steps.

## 1. Create the tables in Supabase (5 min)

1. Open [supabase.com](https://supabase.com) → the Matelio project (the one the app already uses,
   `uztztusuwyhhkgudbyma`).
2. **SQL Editor → New query**, paste everything from [`supabase/panels.sql`](../supabase/panels.sql), press **Run**.
3. **Project Settings → API**: you will need the **Project URL** and the **service_role** key in step 2.

The service_role key can read and change everything. Put it only in Vercel (step 2). Never in the
app, a chat, an email or GitHub.

## 2. Add the settings where the website is hosted (10 min)

AWS Amplify → the website app → **Hosting → Environment variables** (branch **main**) → add each one, then rebuild. (On Vercel: **Settings → Environment Variables**, for
**Production**):

| Name | Value | What it does |
| --- | --- | --- |
| `SUPABASE_URL` | `https://uztztusuwyhhkgudbyma.supabase.co` | Database address |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key from step 1 | Lets the website save orders |
| `OTP_SECRET` | any long random text, 32+ characters | Signs staff and customer login codes |
| `SMTP_USER` | `matelioverse@gmail.com` | Gmail that sends emails |
| `SMTP_PASS` | a Gmail **App Password** (Google Account → Security → App passwords) | Sends codes and order emails |
| `SALES_EMAIL` | where order emails should go, e.g. `hello@matelioverse.com` | Order and quote notifications |
| `PANEL_ADMIN_EMAIL` | the owner's email | First head office admin |
| `PANEL_HUB_EMAIL` | the first hub staff member's email | First hub staff login |
| `PANEL_HUB_ID` | `ahmedabad` (or `gandhinagar`, `surat`, `vadodara`, `rajkot`, `morbi`, `bhavnagar`, `jamnagar`) | That person's hub |
| `SHEETS_WEBHOOK_URL` | from step 3 | Copies orders to Google Sheets |
| `SHEETS_WEBHOOK_SECRET` | any random text, same as in the script | Stops strangers writing to the sheet |

After adding them: **Deployments → … on the latest → Redeploy**.

## 3. Connect the Google Sheet (10 min)

1. Create a Google Sheet, e.g. "Matelio orders".
2. **Extensions → Apps Script**, delete what is there, paste [`docs/google-sheets-apps-script.js`](google-sheets-apps-script.js).
3. Change `SECRET` at the top to the same text as `SHEETS_WEBHOOK_SECRET`. **Save**.
4. **Deploy → New deployment →** gear icon **→ Web app**. Execute as **Me**, access **Anyone**. **Deploy**,
   allow the permissions, copy the **Web app URL** into `SHEETS_WEBHOOK_URL` on Vercel, redeploy.

The sheet gets an **Orders** tab and a **Quotes** tab. Each order is one row, updated when its status changes.

## 4. Sign in and add staff (5 min)

1. Open `/admin`, enter `PANEL_ADMIN_EMAIL`, type the 6-digit code from your email.
2. **Admin → Staff & audit → Add staff** to add more people: head office admins (see everything) or
   hub staff (see one hub only).
3. Hub staff open `/hub` on a tablet or phone at the hub. Keep the screen on and the sound on: new orders ring.

## 5. Set up each hub (ongoing)

1. **Admin → Hubs**: delivery fee, free-delivery limit, handling fee, minimum order, hours, manager.
2. **Hub → Stock**: give every product a rack code (see the rack label guide) and count the stock once.
3. **Hub → Goods received**: record every delivery from suppliers so stock stays right.

## How an order moves

New → Accepted → Picking → Packed → Out for delivery → Delivered.

- **Hub rejects** (no stock): head office moves it to another hub or cancels it.
- **Item short while picking**: send it part-filled (the total is reduced) or keep picking.
- **Delivery failed**: try again, or bring the goods back (they return to stock).
- Stock goes down when an order is **packed**, and back up if it is cancelled after packing or returned.

## Trying it on a computer

Without the Supabase settings, `npm run dev` keeps data in `.data/panel-db.json` and offers two trial
logins: `admin@matelio.local` and `hub@matelio.local`. The sign-in code is shown on screen because
email isn't set up. This trial mode never runs on Vercel.
