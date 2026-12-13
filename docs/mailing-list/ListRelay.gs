/*
  SSAN mailing list relay (Google Apps Script, attached to the mailing list
  Google Sheet). Setup and day-to-day use: docs/MAILING-LIST.md.

  Email the list address from an approved board account, and within about
  five minutes every subscriber in the Sheet gets their own copy: same
  subject, formatting, pictures and attachments, with an unsubscribe line
  added. Replies go to the main SSAN inbox, and a reply that says
  "unsubscribe" marks that person in the Sheet's Unsubscribed column.

  A free Gmail account can send to about 100 people a day. A bigger send
  pauses when the limit is reached and continues by itself as the limit
  resets; the "List send log" sheet records who has had each email, so
  nobody gets one twice.
*/

/* ---------- Settings: fill these in ---------- */

const CONFIG = {
  // The SSAN Gmail address with "+list" before the @.
  LIST_ADDRESS: 'yourssangmail+list@gmail.com',

  // Where replies from subscribers go (the normal SSAN address).
  REPLY_TO: 'yourssangmail@gmail.com',

  // Only emails from these addresses are sent to the list. Add board
  // members' addresses here, in lower case.
  ALLOWED_SENDERS: [
    'yourssangmail@gmail.com',
  ],

  // Shown as the sender's name in subscribers' inboxes.
  FROM_NAME: 'Sikh Student Association at Northeastern',

  FOOTER_TEXT:
    "You're receiving this because you joined the SSAN mailing list " +
    '(northeasternsikhs.org). To unsubscribe, reply "unsubscribe".',
}

/* ---------- Internals ---------- */

const LOG_SHEET = 'List send log'
const UNSUBSCRIBED_HEADER = 'Unsubscribed'
const LABEL_SENT = 'SSAN list/Sent'
const LABEL_REJECTED = 'SSAN list/Not sent'
const LABEL_UNSUBSCRIBE_DONE = 'SSAN list/Unsubscribe handled'
const KEEP_FOR_SUMMARY = 1 // quota kept back for the "sent" confirmation
const TIME_BUDGET_MS = 4.5 * 60 * 1000 // Apps Script stops runs at 6 minutes
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('SSAN Mailing List')
    .addItem('Turn on (check every 5 minutes)', 'install')
    .addItem('Check for emails now', 'processList')
    .addItem('How many can be sent today?', 'showQuota')
    .addToUi()
}

// Run once (menu: Turn on). Checks the inbox every 5 minutes from then on.
function install() {
  ScriptApp.getProjectTriggers()
    .filter((trigger) => trigger.getHandlerFunction() === 'processList')
    .forEach((trigger) => ScriptApp.deleteTrigger(trigger))
  ScriptApp.newTrigger('processList').timeBased().everyMinutes(5).create()
  subscriberSheet_() // adds the Unsubscribed column if missing
  logSheet_()
  SpreadsheetApp.getActive().toast('The mailing list is on. Emails to ' + CONFIG.LIST_ADDRESS + ' are sent within about 5 minutes.')
}

function showQuota() {
  SpreadsheetApp.getUi().alert(
    'Emails that can still be sent today: ' + MailApp.getRemainingDailyQuota() +
    '\nSubscribers: ' + subscribers_().length
  )
}

function processList() {
  const lock = LockService.getScriptLock()
  if (!lock.tryLock(1000)) return // a previous run is still going
  try {
    const started = Date.now()
    handleUnsubscribes_()
    sendListEmails_(started)
  } finally {
    lock.releaseLock()
  }
}

/* ---------- Sending ---------- */

function sendListEmails_(started) {
  const list = CONFIG.LIST_ADDRESS
  const query = '{to:' + list + ' cc:' + list + ' bcc:' + list + ' deliveredto:' + list + '}' +
    ' -label:"' + LABEL_SENT + '" -label:"' + LABEL_REJECTED + '" newer_than:14d'
  const threads = GmailApp.search(query, 0, 20)
  const allowed = CONFIG.ALLOWED_SENDERS.map((address) => address.toLowerCase())

  // Oldest first, so emails go out in the order they were sent.
  const messages = []
  threads.forEach((thread) => {
    thread.getMessages().forEach((message) => {
      const recipients = [message.getTo(), message.getCc(), message.getBcc(), message.getHeader('Delivered-To')]
        .join(',').toLowerCase()
      if (recipients.indexOf(CONFIG.LIST_ADDRESS.toLowerCase()) !== -1) {
        messages.push({ thread: thread, message: message })
      }
    })
  })
  messages.sort((a, b) => a.message.getDate() - b.message.getDate())

  const done = {} // threads already labelled this run
  for (let i = 0; i < messages.length; i++) {
    const thread = messages[i].thread
    const message = messages[i].message
    if (message.isInTrash()) continue

    const sender = addressOf_(message.getFrom())
    if (allowed.indexOf(sender) === -1) {
      if (!done[thread.getId()]) {
        thread.addLabel(label_(LABEL_REJECTED))
        done[thread.getId()] = true
      }
      console.log('Not sent (sender not approved): ' + sender + ' - ' + message.getSubject())
      continue
    }

    const finished = sendOne_(message, sender, started)
    if (!finished) return // out of quota or time; the next run continues
    thread.addLabel(label_(LABEL_SENT))
  }
}

// Sends one list email to everyone who has not had it yet. Returns true
// when everyone has it.
function sendOne_(message, sender, started) {
  const messageId = message.getId()
  const alreadySent = sentTo_(messageId)
  const people = subscribers_().filter((person) => !alreadySent[person.email])
  if (people.length === 0) return true

  const content = contentOf_(message)
  const log = logSheet_()
  let sent = 0

  for (let i = 0; i < people.length; i++) {
    if (MailApp.getRemainingDailyQuota() <= KEEP_FOR_SUMMARY) {
      console.log('Daily sending limit reached; continuing later. Left: ' + (people.length - i))
      return false
    }
    if (Date.now() - started > TIME_BUDGET_MS) return false

    const person = people[i]
    GmailApp.sendEmail(person.email, content.subject, content.plain, {
      htmlBody: content.html,
      attachments: content.attachments,
      inlineImages: content.inlineImages,
      name: CONFIG.FROM_NAME,
      replyTo: CONFIG.REPLY_TO,
    })
    log.appendRow([messageId, content.subject, person.email, new Date()])
    sent += 1
  }

  const total = Object.keys(alreadySent).length + sent
  GmailApp.sendEmail(
    sender,
    'Sent to the SSAN mailing list: ' + content.subject,
    '"' + content.subject + '" was sent to ' + total + ' subscriber(s).\n\n' +
      'The record is in the "' + LOG_SHEET + '" sheet of the mailing list spreadsheet.',
    { name: 'SSAN mailing list' }
  )
  return true
}

function contentOf_(message) {
  let html = message.getBody()
  const attachments = message.getAttachments({ includeInlineImages: false, includeAttachments: true })

  // Pictures placed in the email body: match each "cid:" in the HTML to
  // the inline image in the same position, and keep them inline.
  const inline = message.getAttachments({ includeInlineImages: true, includeAttachments: false })
  const cids = []
  const cidPattern = /src="cid:([^"]+)"/g
  let found
  while ((found = cidPattern.exec(html)) !== null) {
    if (cids.indexOf(found[1]) === -1) cids.push(found[1])
  }
  const inlineImages = {}
  if (cids.length === inline.length) {
    cids.forEach((cid, index) => {
      const key = 'img' + index
      inlineImages[key] = inline[index]
      html = html.split('cid:' + cid).join('cid:' + key)
    })
  } else {
    inline.forEach((image) => attachments.push(image)) // can't place them: attach instead
  }

  const footerHtml =
    '<hr style="border:0;border-top:1px solid #ddd;margin:28px 0 12px">' +
    '<p style="color:#777;font-size:12px;line-height:1.5">' + escapeHtml_(CONFIG.FOOTER_TEXT) + '</p>'

  return {
    subject: message.getSubject() || '(no subject)',
    html: html + footerHtml,
    plain: message.getPlainBody() + '\n\n--\n' + CONFIG.FOOTER_TEXT,
    attachments: attachments,
    inlineImages: inlineImages,
  }
}

/* ---------- Unsubscribes ---------- */

// A reply whose subject, or first line, says "unsubscribe" marks that
// address in the Unsubscribed column.
function handleUnsubscribes_() {
  // Replies land in the inbox; "-from:me" leaves out the list's own copies.
  const threads = GmailApp.search('in:inbox -from:me unsubscribe -label:"' + LABEL_UNSUBSCRIBE_DONE + '" newer_than:30d', 0, 30)
  if (threads.length === 0) return

  const sheet = subscriberSheet_()
  const columns = columns_(sheet)
  const rows = sheet.getDataRange().getValues()
  const listAddress = CONFIG.LIST_ADDRESS.toLowerCase()

  threads.forEach((thread) => {
    thread.getMessages().forEach((message) => {
      const from = addressOf_(message.getFrom())
      if (from === CONFIG.REPLY_TO.toLowerCase() || from === listAddress) return
      const firstLine = (message.getPlainBody() || '').trim().split('\n')[0] || ''
      if (!/unsubscribe/i.test(message.getSubject()) && !/^\s*unsubscribe\b/i.test(firstLine)) return

      for (let r = 1; r < rows.length; r++) {
        if (String(rows[r][columns.email]).trim().toLowerCase() === from) {
          sheet.getRange(r + 1, columns.unsubscribed + 1).setValue('Yes, ' + Utilities.formatDate(new Date(), 'America/New_York', 'yyyy-MM-dd'))
          rows[r][columns.unsubscribed] = 'Yes'
          console.log('Unsubscribed: ' + from)
        }
      }
    })
    thread.addLabel(label_(LABEL_UNSUBSCRIBE_DONE))
  })
}

/* ---------- The Sheet ---------- */

// The form responses sheet: the first sheet with an "Email" column.
function subscriberSheet_() {
  const sheets = SpreadsheetApp.getActive().getSheets()
  for (let i = 0; i < sheets.length; i++) {
    const sheet = sheets[i]
    if (sheet.getName() === LOG_SHEET || sheet.getLastColumn() === 0) continue
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0]
    if (headers.some((header) => /e-?mail/i.test(header))) {
      if (!headers.some((header) => String(header).trim() === UNSUBSCRIBED_HEADER)) {
        sheet.getRange(1, headers.length + 1).setValue(UNSUBSCRIBED_HEADER)
      }
      return sheet
    }
  }
  throw new Error('No sheet with an "Email" column was found. Is the form linked to this spreadsheet?')
}

function columns_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map((h) => String(h).trim())
  return {
    email: headers.findIndex((h) => /e-?mail/i.test(h)),
    firstName: headers.findIndex((h) => /first/i.test(h)),
    unsubscribed: headers.indexOf(UNSUBSCRIBED_HEADER),
  }
}

// Everyone who should get list emails: a valid address, not unsubscribed,
// each address once (people sometimes sign up twice).
function subscribers_() {
  const sheet = subscriberSheet_()
  const columns = columns_(sheet)
  const rows = sheet.getDataRange().getValues().slice(1)
  const seen = {}
  const unsubscribed = {}
  rows.forEach((row) => {
    const email = String(row[columns.email]).trim().toLowerCase()
    if (columns.unsubscribed !== -1 && String(row[columns.unsubscribed]).trim()) unsubscribed[email] = true
  })
  const people = []
  rows.forEach((row) => {
    const email = String(row[columns.email]).trim().toLowerCase()
    if (!EMAIL_PATTERN.test(email) || seen[email] || unsubscribed[email]) return
    seen[email] = true
    people.push({ email: email, firstName: columns.firstName === -1 ? '' : String(row[columns.firstName]).trim() })
  })
  return people
}

function logSheet_() {
  const spreadsheet = SpreadsheetApp.getActive()
  let sheet = spreadsheet.getSheetByName(LOG_SHEET)
  if (!sheet) {
    sheet = spreadsheet.insertSheet(LOG_SHEET)
    sheet.appendRow(['Message ID', 'Subject', 'Sent to', 'Sent at'])
    sheet.setFrozenRows(1)
  }
  return sheet
}

function sentTo_(messageId) {
  const rows = logSheet_().getDataRange().getValues().slice(1)
  const sent = {}
  rows.forEach((row) => {
    if (String(row[0]) === messageId) sent[String(row[2]).toLowerCase()] = true
  })
  return sent
}

/* ---------- Helpers ---------- */

function addressOf_(from) {
  const match = /<([^>]+)>/.exec(from)
  return (match ? match[1] : from).trim().toLowerCase()
}

function label_(name) {
  return GmailApp.getUserLabelByName(name) || GmailApp.createLabel(name)
}

function escapeHtml_(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
