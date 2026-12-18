/**
 * Matelio → Google Sheets
 * Paste this into the Google Sheet: Extensions → Apps Script → replace everything → Save.
 * Then Deploy → New deployment → type "Web app" → Execute as "Me" → Who has access "Anyone"
 * → Deploy → copy the Web app URL into SHEETS_WEBHOOK_URL on Vercel.
 *
 * Every new order adds a row on the "Orders" tab; every status change updates that row.
 * BOQ quote requests go to the "Quotes" tab the same way.
 *
 * Set the same secret here and in SHEETS_WEBHOOK_SECRET on Vercel, so nobody else can write rows.
 */
const SECRET = 'change-me-to-the-same-text-as-SHEETS_WEBHOOK_SECRET';

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    if (SECRET && body.secret !== SECRET) return json({ ok: false, error: 'bad secret' });

    const tabName = body.type === 'quote' ? 'Quotes' : 'Orders';
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(tabName) || ss.insertSheet(tabName);
    const row = body.row || {};
    const keys = Object.keys(row);

    // Header row: created on first use, new columns added on the right when needed.
    let headers = sheet.getLastRow() > 0 ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0] : [];
    if (!headers.length) {
      headers = keys;
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0E3128').setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    }
    keys.forEach((k) => {
      if (headers.indexOf(k) === -1) {
        headers.push(k);
        sheet.getRange(1, headers.length).setValue(k).setFontWeight('bold').setBackground('#0E3128').setFontColor('#FFFFFF');
      }
    });

    const values = headers.map((h) => (row[h] === undefined ? '' : row[h]));

    // Find the existing row by ID (first column), else add a new one.
    const last = sheet.getLastRow();
    let at = -1;
    if (last > 1) {
      const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(body.key)) { at = i + 2; break; }
    }
    if (at > 0) sheet.getRange(at, 1, 1, values.length).setValues([values]);
    else sheet.appendRow(values);

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
