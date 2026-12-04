// Guided Trust demo: sends fraud-report e-mails from YOUR Gmail, with no App Password.
// Setup: script.google.com → New project → paste this → Deploy → New deployment → Web app,
//   Execute as: Me, Who has access: Anyone → Deploy → allow access → copy the Web app URL into backend/.env as GTL_MAIL_WEBHOOK.
// Mail only ever goes to the script owner's own inbox, so a leaked URL can't be used to spam others.
const SECRET = "PASTE_SECRET";

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (d.secret !== SECRET) return ContentService.createTextOutput("bad secret");
  MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), subject: d.subject, body: d.text, htmlBody: d.html });
  return ContentService.createTextOutput("ok");
}

// Run this once from the editor (select testMail → Run) to grant Gmail permission and see a test mail arrive.
function testMail() {
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), "[Guided Trust demo] test", "Apps Script mail works.");
}
