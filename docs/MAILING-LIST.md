# SSAN mailing list

People sign up on the website (Get Involved and the homepage). Their details go to the **SSAN Mailing List** Google Form and land in its Google Sheet (`src/lib/mailingList.js`). To email everyone, a board member sends one email to the **list address**, and a script in the Sheet sends a copy to every subscriber.

## Sending an email to the list

1. Write the email as usual: formatting, pictures in the body and attachments all work.
2. Send it **to the list address** (`<SSAN Gmail>+list@gmail.com`) from an approved account. You can put it in To, Cc or Bcc.
3. Within about 5 minutes every subscriber gets their own copy from "Sikh Student Association at Northeastern", with an unsubscribe line at the bottom. You get a confirmation email with the number of people it reached.

Things to know:

- **Start a new email each time.** Don't reply in the thread of an earlier list email, because that thread is already marked as sent.
- **Only approved senders.** Emails to the list address from anyone not in `ALLOWED_SENDERS` are ignored and labelled **SSAN list/Not sent** in the SSAN Gmail.
- **About 100 emails a day.** That is Google's limit for a free Gmail account. A bigger send stops at the limit and carries on by itself when the limit resets, about 24 hours later. Nobody gets a copy twice. The **List send log** sheet shows who has had each email. To check what's left today: Sheet menu **SSAN Mailing List → How many can be sent today?**
- **Replies** from subscribers go to the main SSAN inbox, not to the whole list.
- **Unsubscribing.** A reply that says "unsubscribe" in its subject or first line puts "Yes" and the date in that person's **Unsubscribed** cell in the Sheet. To remove someone by hand, type anything in their Unsubscribed cell. Don't delete rows.

## One-time setup

Do all of this signed in to the **SSAN Google account**: the one that owns the Form and Sheet, and whose Gmail does the sending.

1. Open the mailing list **Google Sheet** (from the Form: **Responses → View in Sheets**).
2. **Extensions → Apps Script.** Delete the sample code, and paste in all of [`mailing-list/ListRelay.gs`](mailing-list/ListRelay.gs).
3. At the top, under `CONFIG`, fill in:
   - `LIST_ADDRESS`: the SSAN Gmail address with `+list` before the `@`, for example `ssanboston+list@gmail.com`. Gmail delivers mail for `+list` to the normal inbox; no new account is needed.
   - `REPLY_TO`: the normal SSAN Gmail address.
   - `ALLOWED_SENDERS`: the SSAN address and each board member who may send to the list, in lower case.
4. Save (the disk icon), and name the project, for example "SSAN mailing list".
5. Go back to the Sheet and reload it. A new menu, **SSAN Mailing List**, appears. Choose **Turn on**.
6. Google asks for permission:
   - Choose the SSAN account.
   - If you see "Google hasn't verified this app", choose **Advanced → Go to SSAN mailing list**. This is your own script, so that warning is expected.
   - **Allow.**

   The script needs Gmail (to read list emails and send copies) and this spreadsheet.
7. **Test it** while the list has no real subscribers yet:
   - Sign up on the website with your own email.
   - Then email the list address from an approved account with the subject "Test".
   - Within about 5 minutes you should get the test email and the confirmation.
   - Afterwards, delete the test rows from the Sheet.

**Changing approved senders later:** Extensions → Apps Script, edit `ALLOWED_SENDERS`, save. No need to turn it on again.

## How it works

- The script checks the SSAN Gmail every 5 minutes (a time trigger, created by **Turn on**). It looks for emails sent to the list address in the last 14 days that are not yet labelled **SSAN list/Sent** or **SSAN list/Not sent**.
- Subscribers are the rows of the form's response sheet with a valid email and an empty Unsubscribed cell. Each address is counted once.
- Each copy is sent with `GmailApp.sendEmail`, from the SSAN account, to one person, and recorded in **List send log** before the next one is sent.
- The website's sign-up box only adds rows. Nothing on the website can read the Sheet or send email.
- To stop the list: Extensions → Apps Script → Triggers (the clock icon), and delete the `processList` trigger.

## When something goes wrong

| Problem | Check |
|---|---|
| Nothing was sent | Is the sender in `ALLOWED_SENDERS`? Look for the **SSAN list/Not sent** label in the SSAN Gmail. Then check Apps Script → **Executions** for errors. |
| Only some people got it | The daily limit was reached; it continues by itself. Use **How many can be sent today?** |
| Sign-ups stopped appearing | A form question was deleted and re-added, which changes its ID. See `src/lib/mailingList.js`. |
| Script asks for permission again | Someone edited the script in a way that needs new access. Run **Turn on** again and allow. |
