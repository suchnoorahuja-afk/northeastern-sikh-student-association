# Google Drive photo sync

Photos added to the SSAN Google Drive folder **SSAN Website Photos** are published to the website gallery automatically, within about an hour. Anything in that folder becomes public.

## For e-board members

1. Add photos to the **SSAN Website Photos** folder in Google Drive. Subfolders (for example one per event) and shortcuts to photos are included. Videos are skipped.
2. Within about an hour, they appear at the end of the public gallery. To publish sooner, run the sync by hand (see below).
3. To take a photo down, delete it in **Admin → Gallery**. Deleting or moving it in Drive does **not** remove it from the website.
4. Optional: to give a photo a caption, add a description in Drive (right-click the file → File information → Details → Description) **before** it syncs. Captions and alt text can also be edited in the admin.

Things to know:

- Originals in Drive are never changed or deleted. The website stores a resized copy of up to 2000 px with location data removed.
- iPhone HEIC photos are converted automatically.
- A photo deleted in the admin is never imported again, even if it stays in Drive.
- Only add photos that the people in them are comfortable having on a public website.

**Turning approval back on:** in `.github/workflows/sync-drive-photos.yml`, change `SYNC_REQUIRE_APPROVAL: '0'` to `'1'` and commit. New photos then arrive hidden, in **Admin → Gallery → Waiting for Approval**, with Approve and Reject buttons.

## How it works

- `.github/workflows/sync-drive-photos.yml` runs `scripts/sync-drive-photos.mjs` every hour on GitHub Actions. You can also run it from GitHub: **Actions → Sync Drive photos to gallery → Run workflow**. Tick **dry run** to only list what would be imported.
- The script signs in to Google as the service account `ssan-photo-sync@ssan-website.iam.gserviceaccount.com` (Google Cloud project `ssan-website`). That account has **Viewer** access to the Drive folder only.
- New photos are uploaded to the Supabase `gallery` bucket under `drive/`, then added to `gallery_photos` with `is_published = true` (or `false` when approval is turned on).
- Every imported Drive file ID is recorded in `gallery_drive_imports`. That table is what stops photos being imported twice.
- Database changes: `docs/GALLERY-DRIVE-SYNC.sql`. Visitors can only read rows where `is_published = true`; admins can read all rows.

## Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Entire contents of the service account's JSON key file |
| `DRIVE_FOLDER_ID` | ID of the Drive folder (the part of its URL after `/folders/`) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key. It bypasses all database security: never put it in the website or a `VITE_` variable |

Anyone with write access to the GitHub repository can read these secrets through a workflow. Limit write access to trusted maintainers.

## Troubleshooting

Open the latest run under GitHub **Actions** and read the **Sync photos** step.

| Message | Fix |
|---|---|
| `Missing required environment variable …` | Add the named secret in GitHub. |
| `not a valid service account key` | Re-paste the whole `.json` file into `GOOGLE_SERVICE_ACCOUNT_JSON`. |
| `Google sign-in failed` | The key was deleted or disabled. Create a new key in Google Cloud and update the secret. |
| `Drive folder not found` | Check `DRIVE_FOLDER_ID`, and that the folder is still shared with the service account. |
| `gallery_drive_imports is missing` | Run `docs/GALLERY-DRIVE-SYNC.sql` in Supabase. |
| `skip (preview not ready yet)` | Normal for brand-new HEIC files. They are picked up on the next run. |

**Rotating the Google key:** in Google Cloud → IAM & Admin → Service accounts → `ssan-photo-sync` → Keys, add a new JSON key, update the GitHub secret, then delete the old key.

**Scheduled runs pausing:** if the repository is public, GitHub pauses scheduled workflows after 60 days with no commits. Re-enable it from the Actions tab.
