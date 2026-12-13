# Google Drive photo sync

The website gallery **mirrors** the SSAN Google Drive folder **SSAN Website Photos**. Once an hour, a sync:

- **publishes** every photo in the folder that isn't on the website yet;
- **removes** every gallery photo that isn't in the folder, including any uploaded some other way;
- **orders** the gallery newest upload first. The newest photo is also the large cover photo on the homepage.

Everything in the folder is public.

## For e-board members

| To… | Do this |
|---|---|
| Add a photo | Upload it to the **SSAN Website Photos** folder. It's on the website within about an hour. |
| Remove a photo | Delete it from the Drive folder. It comes off the website at the next sync. |
| Fix a photo (for example one that's sideways) | Edit the photo on your computer, then in Drive right-click the file → **File information → Manage versions → Upload new version**. The website swaps in the new version at the next sync and keeps it in the same place. (Uploading it as a new file instead makes it the newest photo.) |
| Caption a photo | In Drive, right-click the file → **File information → Details**, and add a **Description**. The website picks it up at the next sync. |
| Publish right away | On GitHub: **Actions → Sync Drive photos to gallery → Run workflow**. |

Things to know:

- Subfolders (for example one per event) and shortcuts to photos are included. Videos and other files are skipped.
- Originals in Drive are never changed. The website stores a copy resized to at most 2000 px, with location data removed. iPhone HEIC photos are converted.
- **Admin → Gallery** shows what's live, but photos can't be changed there. Anything changed there would be undone by the next sync.
- Only add photos that the people in them are comfortable having on a public website.

## How it works

- `.github/workflows/sync-drive-photos.yml` runs `scripts/sync-drive-photos.mjs` every hour on GitHub Actions. You can also run it by hand: **Actions → Sync Drive photos to gallery → Run workflow**.
  - **Only list what would change**: a dry run that changes nothing.
  - **Allow an empty folder to clear the gallery**: see *Safety* below.
- The script signs in to Google as the service account `ssan-photo-sync@ssan-website.iam.gserviceaccount.com` (Google Cloud project `ssan-website`). That account has **Viewer** access to the Drive folder only.
- New photos are uploaded to the Supabase `gallery` bucket as `drive/<Drive file ID>.jpg`, with an 800 px copy at `drive/thumbs/<Drive file ID>.jpg` that the photo grids load, and added to `gallery_photos` with `drive_file_id` set. Removed photos (and their thumbnails) are deleted from both the table and the bucket. Photos synced before thumbnails existed get one on the next run; until then the grids show the full photo.
- Each photo records the version of the Drive file it came from in `drive_version` (the file's checksum). When a new version is uploaded in Drive, the next run stores it as `drive/<Drive file ID>-<version>.jpg` (a new name, so browsers don't keep the old one), points the row at it and deletes the old copy. Renaming a file or editing its description doesn't count as a new version. Column setup: `docs/UPDATE-2026-12.sql`.
- Each run adds at most 40 photos. Bigger uploads finish over the following runs.
- Database setup: `docs/GALLERY-DRIVE-SYNC.sql`. Visitors can only read rows where `is_published = true`. The `gallery_drive_imports` table it creates is no longer used by the mirror.

**Safety:** if the folder appears empty while the website has photos, the sync stops without removing anything and the run is marked as failed. This protects against the folder being unshared, deleted or replaced. To deliberately empty the gallery, run the workflow by hand with **Allow an empty folder to clear the gallery** ticked.

**Before the mirror (December 2026):** the 32 photos uploaded by hand before the switch were saved to `Downloads\SSAN gallery backup 2026-12-10` on the computer that set this up, with a `captions.csv`. To bring any back, upload them to the Drive folder.

## Secrets (GitHub → Settings → Secrets and variables → Actions)

| Secret | Value |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Entire contents of the service account's JSON key file |
| `DRIVE_FOLDER_ID` | ID of the Drive folder (the part of its URL after `/folders/`) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key. It bypasses all database security: never put it in the website or a `VITE_` variable |

Anyone with write access to the GitHub repository can read these secrets through a workflow. Limit write access to trusted maintainers.

If the gallery should mirror a different folder, share the new folder with the service account as **Viewer**, then update `DRIVE_FOLDER_ID` and the folder link in `src/pages/admin/GalleryAdmin.jsx`. The first sync replaces the gallery with the new folder's photos.

## Troubleshooting

Open the latest run under GitHub **Actions** and read the **Sync photos** step. Each run prints how many photos are in Drive and in the gallery, and what it added, removed and updated.

| Message | Fix |
|---|---|
| `Missing required environment variable …` | Add the named secret in GitHub. |
| `not a valid service account key` | Re-paste the whole `.json` file into `GOOGLE_SERVICE_ACCOUNT_JSON`. |
| `Google sign-in failed` | The key was deleted or disabled. Create a new key in Google Cloud and update the secret. |
| `Drive folder not found` | Check `DRIVE_FOLDER_ID`, and that the folder is still shared with the service account. |
| `The Drive folder looks empty, so nothing was removed` | The folder was emptied, unshared or replaced. See *Safety* above. |
| `missing the sync columns` | Run `docs/GALLERY-DRIVE-SYNC.sql` in Supabase. |
| `shortcut(s) to files not shared with …` | Share the original folder with the service account, or move the photos into the Drive folder. |
| `skip (preview not ready yet)` | Normal for brand-new HEIC files. They're picked up on the next run. |

**Rotating the Google key:** in Google Cloud → IAM & Admin → Service accounts → `ssan-photo-sync` → Keys, add a new JSON key, update the GitHub secret, then delete the old key.

**Scheduled runs pausing:** if the repository is public, GitHub pauses scheduled workflows after 60 days with no commits. Re-enable it from the Actions tab.
