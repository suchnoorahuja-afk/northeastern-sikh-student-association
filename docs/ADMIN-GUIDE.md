# SSAN Admin Guide

This guide is for authorized Sikh Student Association at Northeastern officers managing website content at `https://www.northeasternsikhs.org/admin`.

## Sign in safely

1. Open the Admin URL directly and sign in with your individual account.
2. Never share passwords or use a shared officer login.
3. Confirm you are on `northeasternsikhs.org` before entering credentials.
4. Sign out when using a shared device.

If access is denied, ask a current Supabase organization administrator to verify both the Auth account and administrative authorization. Do not ask anyone to disable security policies.

## Before changing content

- Save the current source workbook or other source material in organization-owned storage.
- For a replacement import, review every preview row before publishing.
- Keep only one Admin tab open while editing.
- After saving, refresh the corresponding public page and check desktop and mobile layouts.

## Schedule

Events come from the SSAN Events Google Calendar, not from the admin site. Add, edit or delete an event in the calendar and the website follows within an hour. Events marked Private are left off. In an event's description, a line such as `Category: Seva` sets its category, and the first link becomes its "Event details" button. The admin **Schedule** section shows what is live. Each event has its own shareable page, and visitors can subscribe to the whole calendar from the Schedule page. See [CALENDAR-SYNC.md](CALENDAR-SYNC.md).

## Sikh Gazette

1. Open **Sikh Gazette** and select the issue PDF.
2. Enter the requested issue information.
3. Wait for the generated first-page cover and inspect it.
4. Publish once, then open the issue from the public Gazette page.

Use an accessible, reasonably sized PDF. If upload fails, check the file type/size and connection. Refresh before retrying to see whether a database record or file was already created. Report any orphaned-file warning to a Supabase administrator with the exact bucket/path shown.

Deleting an issue removes its public record and attempts to remove associated files. Confirm you selected the correct issue and retain the original PDF first.

## E-Board

Use **Add member** or **Edit** to maintain name, role, biography, links, and photo. Use the arrow controls to set public order. Check portrait cropping on both phone and desktop after saving.

Deleting a member is permanent and may also remove the stored photo. Keep the original image and confirm the name in the prompt before proceeding.

## Member Archive

1. Start from `public/SSAN-Member-Archive-Template.xlsx`.
2. Keep **Member Archive** as the first sheet and **Roles** as the second.
3. Preserve the expected fields: Name, Role, Graduation Year, Phone Number, Email, and LinkedIn.
4. Upload, resolve validation errors, inspect the preview, then publish.

Publishing replaces the complete archive. Store the prior workbook before publishing. Treat phone numbers and email addresses as personal information and keep workbooks in access-controlled organization storage.

## Photo Gallery

Photos come from the SSAN Website Photos folder in Google Drive, not from the admin site. Add or delete a photo in the folder and the website follows within an hour, newest first. A file's Drive description becomes its caption. The admin **Photo Gallery** section shows what is live. See [GALLERY-DRIVE-SYNC.md](GALLERY-DRIVE-SYNC.md).

## Get Involved

Add or edit the title, description, link, deadline/status, and other requested details. Use the arrow controls to set public order. Close an opportunity when applications should stop without removing its history; delete only when the listing should be removed entirely.

Test every submitted link in a new tab. Do not publish private forms, edit links, or documents that require unintended permissions.

## Mailing list

People sign up on the website; their details land in the SSAN Mailing List Google Sheet. To email everyone, send one email to the list address (the SSAN Gmail with `+list`) from an approved account; every subscriber gets a copy within about 5 minutes (up to about 100 a day). Setup and details: [MAILING-LIST.md](MAILING-LIST.md).

## Announcement

A one-line banner across the top of every page for news that shouldn't be missed: a room change, this week's Gurpurab program, applications closing. Write the message (up to 240 characters), optionally add an `https://` link (shown as "Details"), and click **Show on website**. **Turn banner off** when it's no longer current. Visitors can close the banner; a new or edited message shows again. Created by [UPDATE-2026-12.sql](UPDATE-2026-12.sql).

## Visitor numbers

Visits are counted with Vercel Web Analytics: no cookies, no personal data. See them in the Vercel dashboard → the project → **Analytics** (it must be enabled there once).

## Pages

Switch a page off to hide it from the public, for example a section that is out of date or not ready yet. It leaves the menu, the footer and the links on other pages (including its section on the homepage), and its address shows a short "not available" notice. Its content is kept, so switching it back on restores it. While signed in you can still open a hidden page to check it; a banner marks it as hidden. Home and Admin cannot be hidden. The setting is stored in the `site_pages` table, created by [PAGE-VISIBILITY.sql](PAGE-VISIBILITY.sql).

## When something goes wrong

- Copy the exact error text and note which action/file caused it; never include passwords or keys.
- Refresh the public page before retrying a save, upload, or delete.
- Do not weaken RLS, Storage policies, or authentication to bypass an error.
- Escalate repeated failures to a technical maintainer with the time, browser, action, and safe screenshot.
- For accidental replacement/deletion, stop editing and use the latest backup and deployment/ownership contacts.
# Member Archive Coming soon switch

In **Member Archive**, enable **Coming soon** to hide the public archive while uploading. Changes save immediately; disable it when ready to show members. Uploading does not automatically disable Coming soon. Initial database setup is described in [Member Archive visibility setup](MEMBER-ARCHIVE-VISIBILITY.md).

