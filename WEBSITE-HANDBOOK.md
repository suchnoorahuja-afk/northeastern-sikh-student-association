# SSAN website handbook

Everything about how the Sikh Student Association at Northeastern (SSAN) website works, written for the board member who maintains it and for the AI assistant helping them. It was written in December 2026, when the site was handed over. Where it and the code disagree, trust the code, and then fix this file.

**If you are the new maintainer:** read sections 1–3, then give this whole file to your AI assistant at the start of a session ("Read WEBSITE-HANDBOOK.md before we start"). Tools that load a project file automatically will do it for you if you copy this file to `CLAUDE.md` or `AGENTS.md`.

**If you are an AI assistant:** read section 16 (rules for working on this site) before changing anything.

---

## Contents

1. [What the site is](#1-what-the-site-is)
2. [Accounts and services](#2-accounts-and-services)
3. [How it fits together](#3-how-it-fits-together)
4. [Repository map](#4-repository-map)
5. [Public pages](#5-public-pages)
6. [Admin area](#6-admin-area)
7. [Database and file storage (Supabase)](#7-database-and-file-storage-supabase)
8. [Automatic syncs (GitHub Actions)](#8-automatic-syncs-github-actions)
9. [Hosting and deployment (Vercel)](#9-hosting-and-deployment-vercel)
10. [Mailing list](#10-mailing-list)
11. [Hiding pages](#11-hiding-pages)
12. [Design system](#12-design-system)
13. [Religious content](#13-religious-content)
14. [Working on the code](#14-working-on-the-code)
15. [Common tasks](#15-common-tasks)
16. [Rules for AI assistants](#16-rules-for-ai-assistants)
17. [Known quirks and history](#17-known-quirks-and-history)
18. [Other documents](#18-other-documents)

---

## 1. What the site is

- **Live site:** https://www.northeasternsikhs.org
- **Admin:** https://www.northeasternsikhs.org/admin (board members with an account)
- **Instagram:** @SSANBoston
- **Purpose:** tell students what SSAN is, list events, show the E-Board, Sikh Gazette issues, photos, local Gurdwaras and ways to get involved, and collect mailing-list sign-ups.

The site is not an official Northeastern University website (the footer says so).

**Day-to-day content mostly doesn't need the website at all:**

| Content | Where board members change it |
|---|---|
| Events | The **SSAN Events** Google Calendar (synced hourly) |
| Photos | The **SSAN Website Photos** Google Drive folder (synced hourly) |
| Mailing list emails | Email the list address from the SSAN Gmail |
| E-Board, Gazette, Get Involved, Member Archive, announcement banner, hiding pages | `/admin` |
| Gurdwara list and schedules | Code: `src/data/gurdwaras.js` |
| About page and homepage text | Code: `src/pages/About.jsx`, `src/pages/Home.jsx` |

## 2. Accounts and services

The site depends on these services. Make sure at least two current board members can sign in to each one before the outgoing maintainer leaves. Keep passwords, keys and recovery codes in a password manager, never in this repository, a chat or a document.

| Service | What it does here | Notes |
|---|---|---|
| **GitHub** repository `northeastern-sikh-student-association` | The code. Runs the hourly syncs (Actions). Holds the sync secrets. | In December 2026 it lived under a board member's personal GitHub account (`suchnoorahuja-afk`). Transfer it to the next maintainer or an SSAN organization so it isn't tied to one student. The link to it in `src/pages/admin/ScheduleAdmin.jsx` (`SYNC_RUNS_URL`) must then be updated. |
| **Vercel** | Hosts the site, builds it on every push to `main`, runs two small server functions, counts visits (Web Analytics). | Environment variables live here (section 9). |
| **Supabase** | Database, admin sign-in, and stored files (Gazette PDFs, E-Board photos, gallery photos). | Section 7. |
| **SSAN Google account** (`ssanuboston@gmail.com`) | Owns the Events calendar, the Website Photos Drive folder, the Mailing List form and sheet, and the mailing-list script. Sends the list emails. | Everything Google-side should stay owned by this account, not a personal one. |
| **Google Cloud project** `ssan-website` | Holds the service account `ssan-photo-sync@ssan-website.iam.gserviceaccount.com`, which the syncs use to read the calendar and the Drive folder. | Its key is a GitHub secret. |
| **Domain registrar / DNS** for `northeasternsikhs.org` | Points the domain at Vercel. | Record which registrar and who can log in in the private ownership register. Renewal must not lapse. |

[docs/DEPLOYMENT-AND-OWNERSHIP.md](docs/DEPLOYMENT-AND-OWNERSHIP.md) has the officer-transition checklist.

## 3. How it fits together

```
Visitors ──► Vercel ──► React single-page app (built by Vite from src/)
                │            │  reads public data with the publishable key
                │            ▼
                │        Supabase: database (RLS), Auth, Storage
                │            ▲
                │            │  writes with the service-role key (GitHub secret)
                │        GitHub Actions, hourly at :23
                │            ├─ scripts/sync-calendar-events.mjs ◄── SSAN Events Google Calendar
                │            └─ scripts/sync-drive-photos.mjs   ◄── SSAN Website Photos Drive folder
                │
                ├─ /calendar.ics ──► api/calendar.js    (subscribe-able event feed)
                └─ /events/…     ──► api/event-page.js  (event page with link-preview tags)

Website sign-up box ──► SSAN Mailing List Google Form ──► Google Sheet
Board email to ssanuboston+list@gmail.com ──► Apps Script in that Sheet ──► one copy per subscriber
```

- **Stack:** React 19, React Router 7, Vite 8, Supabase JS client, Leaflet (Gurdwara map), react-pdf (Gazette covers in admin), xlsx (Member Archive upload), `@vercel/analytics`.
- The browser only ever has the **publishable** Supabase key. Everything a visitor must not do is blocked by Supabase row-level security (RLS), not by hiding buttons.
- The **service-role** key (bypasses all security) exists only as a GitHub Actions secret for the syncs.

## 4. Repository map

```
.github/workflows/      hourly sync jobs (calendar, photos)
api/                    Vercel functions: calendar.js, event-page.js; _shared.js = helpers (not a function)
docs/                   maintainer guides, SQL setup scripts, brand originals, mailing-list script
public/                 static files served as-is: logos, favicons, social image, robots.txt, sitemap.xml,
                        site.webmanifest, Member Archive Excel template
scripts/                the two sync scripts + lib/sync-common.mjs (env checks, Google sign-in, Supabase admin client)
src/
  main.jsx              entry point
  App.jsx               layout (header, nav, footer, announcement bar), routes, scroll-to-top, analytics
  App.css               older base styles and admin styles (loaded first)
  editorial.css         the public design system (loaded second, wins): tokens, header/footer, homepage (hp-),
                        schedule (cal-), E-Board (dir-), Gazette (gz-), About, mailing list (ml-), cursor
  index.css             reset and shared variables (radius, spacing, transition)
  components/           shared pieces (see section 5)
  data/gurdwaras.js     Gurdwara names, addresses, map coordinates, weekly schedules
  lib/                  one file per data source: events, gallery, gazettes, eboard, memberArchive,
                        announcement, sitePages, archiveSettings, mailingList, calendarFiles, supabase client,
                        externalUrls (link safety), uploadFiles
  pages/                one file per page; pages/admin/ = admin sections
vercel.json             caching headers and URL rewrites
WEBSITE-HANDBOOK.md     this file
```

## 5. Public pages

Every page except Home and Admin can be hidden from the public (section 11). Each page sets its own browser title and share description in `src/components/RouteMetadata.jsx`.

| Route | File | Content comes from | Notes |
|---|---|---|---|
| `/` Home | `pages/Home.jsx` | `events` (next 4), `gazettes` (latest), `gallery_photos` (newest) | Sections: introduction with a slideshow of the newest photos; Sikhi · Seva · Sangat; upcoming events; "From our gatherings" photo strip; latest Gazette; "Everyone is welcome" with the mailing-list sign-up and links. Sections for hidden pages are left out. |
| `/schedule` | `pages/Schedule.jsx` | `events` | Category filter buttons are built from the categories in use. "Subscribe" (Google / Apple / Outlook) and per-event "Add to calendar". Empty state: `components/NoEvents.jsx`. |
| `/events/<id>-<slug>` | `pages/EventPage.jsx` + `api/event-page.js` | `events` | One page per event, for sharing. The Vercel function adds the event's title, date and place to the page's preview tags, so links shared on Instagram, iMessage or WhatsApp show a proper card. Lives under the Schedule page's visibility switch. |
| `/calendar.ics` | `api/calendar.js` | `events` | iCalendar feed for subscribing. Empty if Schedule is hidden. |
| `/eboard` | `pages/EBoard.jsx` | `eboard_members` | Photo grid in admin-set order. |
| `/gazette` | `pages/Gazette.jsx` | `gazettes` | Current issue large, back issues grouped by year. Issues open in a new tab. |
| `/gallery` | `pages/Gallery.jsx` | `gallery_photos` (published) | Masonry grid, "Load more", lightbox. Captions come from the Drive file description. |
| `/gurdwaras` | `pages/Gurdwaras.jsx`, `components/GurdwaraMap.jsx` | `src/data/gurdwaras.js` | Leaflet map (OpenStreetMap tiles) and weekly divan schedules. Edit the data file to change them. |
| `/archive` | `pages/MemberArchive.jsx` | `member_archive`, `member_archive_settings` | Former members. Has its own "Coming soon" switch in admin. Contains personal contact details, so treat the source workbooks as private. |
| `/applications` (menu: Get Involved) | `pages/Applications.jsx` | `involvement_opportunities` | Open applications and sign-ups, other ways to take part, the mailing-list sign-up (`#mailing-list`). |
| `/about` | `pages/About.jsx` | Text in the file | Mission, the three pillars, what SSAN does, "You do not have to be Sikh to join us." |
| anything else | `pages/NotFound.jsx` | | |

**Shared components**

- `AnnouncementBar.jsx`: the site-wide banner (`site_announcement`). Visitors can dismiss it; a new or edited message shows again (remembered in the browser as `ssan-announcement-dismissed`).
- `MailingListSignup.jsx`: the sign-up form (section 10). Has a hidden "website" field that only bots fill in; those submissions are silently dropped.
- `PageGate.jsx`, `PageLink.jsx`, `PageVisibilityProvider.jsx`: page hiding (section 11).
- `EventActions.jsx`, `CalendarSubscribe.jsx`: calendar buttons, built by `lib/calendarFiles.js`.
- `RouteMetadata.jsx`: per-page title, description, canonical URL and share tags.

## 6. Admin area

- **URL:** `/admin`. Not linked prominently; the footer has an "Admin Access" link. `robots.txt` keeps search engines out.
- **Sign-in:** email and password through Supabase Auth (`supabase.auth.signInWithPassword` in `pages/Admin.jsx`). Each board member has their own account; never share one.
- **Who counts as an admin:** a signed-in user whose ID is in the `admin_users` table. The database policies check this, not the website. The member-archive "Coming soon" switch is the exception: its policy lists officer user IDs directly (section 7).
- **Sections** (the `sections` list in `pages/Admin.jsx`):

| Section | What it does |
|---|---|
| Schedule | Read-only view of what's live. Events are changed in Google Calendar. |
| Sikh Gazette | Upload an issue PDF. The browser renders page one as the cover (react-pdf). Stored in the `gazettes` bucket. Edit or delete issues. |
| E-Board | Add, edit, reorder and remove members and photos (`eboard` bucket). |
| Member Archive | Upload the Excel workbook (template: `public/SSAN-Member-Archive-Template.xlsx`), preview, publish. **Publishing replaces the whole archive** (RPC `replace_member_archive`). "Coming soon" switch hides the public page. |
| Get Involved | Add, edit, order, close or delete opportunities (title, description, link, category, status: open / coming soon / closed). |
| Photo Gallery | Read-only view. Photos are changed in the Drive folder. |
| Announcement | The site-wide banner: message (up to 240 characters), optional `https://` link, on/off. |
| Pages | Switch public pages on and off (section 11). |

Step-by-step officer instructions: [docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md).

## 7. Database and file storage (Supabase)

**Tables** (all in the `public` schema, all with RLS):

| Table | Holds | Written by |
|---|---|---|
| `events` | `event_date`, `title`, `time` (display text), `location`, `category`, `description`, `link`, `gcal_event_id`, `starts_at`, `ends_at`, `end_date` | Calendar sync only |
| `gallery_photos` | `image_url`, `image_path`, `caption`, `alt_text`, `display_order`, `is_published`, `drive_file_id`, `drive_version` | Photo sync only |
| `gazettes` | `issue_date`, `title`, `description`, `link`, `file_path`, `cover_url`, `cover_path` | Admin |
| `eboard_members` | `name`, `role`, `photo_url`, `photo_path`, `display_order` | Admin |
| `involvement_opportunities` | `title`, `description`, `link`, `category`, `status`, `display_order` | Admin |
| `member_archive` | name, role, graduation year, phone (`contact_info`), email, LinkedIn, `display_order` | Admin, via RPC `replace_member_archive` |
| `member_archive_settings` | one row: `coming_soon` | Admin |
| `site_pages` | one row per hideable page: `slug`, `hidden` | Admin |
| `site_announcement` | one row: `message`, `link`, `is_active`, `updated_at` | Admin |
| `admin_users` | `user_id` of each admin | By hand in Supabase |
| `gallery_drive_imports` | Left over from an earlier photo-approval design; no longer used. | Nobody |

**Storage buckets:** `gazettes` (PDFs and covers), `eboard` (photos), `gallery` (synced photos under `drive/`, thumbnails under `drive/thumbs/`). Public read; writes for admins (or the service role).

**RPCs:** `replace_member_archive` (used by admin). `replace_events` (from the old Excel schedule upload, no longer used by the website).

**Security model:** anyone can read published content; only rows in `admin_users` can write; the syncs use the service role. Pattern used in every newer policy:

```sql
exists (select 1 from public.admin_users where admin_users.user_id = auth.uid())
```

[docs/SUPABASE-SECURITY-CHECKLIST.md](docs/SUPABASE-SECURITY-CHECKLIST.md) is the manual review checklist.

**Schema changes are made by hand.** There are no migrations. Each change is a SQL file in `docs/` that someone ran once in Supabase → SQL Editor. All are safe to re-run except where noted:

| File | Adds |
|---|---|
| `docs/MEMBER-ARCHIVE-VISIBILITY.sql` | `member_archive_settings` (needs a real officer UUID put in first; not re-runnable as written) |
| `docs/GALLERY-DRIVE-SYNC.sql` | gallery sync columns and read policies |
| `docs/CALENDAR-SYNC.sql` | `events.gcal_event_id` |
| `docs/PAGE-VISIBILITY.sql` | `site_pages` |
| `docs/UPDATE-2026-12.sql` | event start/end times, `gallery_photos.drive_version`, `site_announcement` |

When a change needs a new column or table: write a new SQL file in `docs/`, have it run in Supabase **before** the code that uses it goes live, and add it to this table.

**Adding an admin:** create their user in Supabase → Authentication → Users (or have them sign up if enabled), then add a row with their user ID to `admin_users` (check the table's columns in the Table Editor first). To let them use the Member Archive "Coming soon" switch, also add their UUID to that table's update policy. **Removing an admin:** delete their `admin_users` row, remove them from that policy, and delete or disable their Auth user.

## 8. Automatic syncs (GitHub Actions)

Both run every hour at 23 minutes past, and can be run by hand: GitHub → **Actions** → the workflow → **Run workflow** (with a "dry run" option that only lists changes).

**Calendar → events** (`scripts/sync-calendar-events.mjs`, [docs/CALENDAR-SYNC.md](docs/CALENDAR-SYNC.md))

- Mirrors the SSAN Events calendar from August 1 of the current academic year to six months ahead: adds, updates, and deletes website events to match.
- Skips events marked Private, cancelled events and untitled events.
- A description line `Category: Seva` sets the category; the first link in the description becomes the "Event details" button.
- Stores display text (`time`) plus exact times for calendar apps.

**Drive folder → gallery** (`scripts/sync-drive-photos.mjs`, [docs/GALLERY-DRIVE-SYNC.md](docs/GALLERY-DRIVE-SYNC.md))

- Mirrors the SSAN Website Photos folder (including subfolders), newest first. Resizes to 2000 px, strips location data, converts HEIC, makes 800 px thumbnails.
- "Upload new version" in Drive replaces a photo in place.
- At most 40 new photos per run.
- **Safety stop:** if the folder looks empty while the site has photos, it removes nothing and fails. Clearing the gallery on purpose needs the "Allow an empty folder" option.

**Secrets** (GitHub → Settings → Secrets and variables → Actions): `GOOGLE_SERVICE_ACCOUNT_JSON`, `GOOGLE_CALENDAR_ID`, `DRIVE_FOLDER_ID`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Anyone with write access to the repository can read them through a workflow, so keep write access to trusted maintainers.

**If the repository is public,** GitHub pauses scheduled workflows after 60 days without commits. Re-enable them from the Actions tab.

## 9. Hosting and deployment (Vercel)

- **Deploys:** every push to `main` builds (`npm run build`) and goes live within about a minute. Other branches may get preview URLs, depending on the Vercel settings.
- **Environment variables (Vercel project settings):** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. Used by the website and by the `api/` functions. Nothing secret belongs in a `VITE_` variable; it ends up in the browser.
- **`vercel.json`:**
  - caches `/assets/*` forever (file names change on every build) and images for a day;
  - rewrites `/calendar.ics` → `api/calendar`, `/events/:slug` → `api/event-page`, everything else → the app (so React Router handles routes).
- **Functions** (`api/`): plain `export async function GET(request)`. Files starting with `_` are helpers, not functions. They read Supabase with the publishable key, so RLS applies.
- **Analytics:** Vercel Web Analytics (`<Analytics />` in `App.jsx`). No cookies. See Vercel → the project → Analytics.
- **Rollback:** in Vercel, promote the last good deployment; then revert the bad commit in Git. A code rollback does not restore deleted data.

## 10. Mailing list

Full setup and troubleshooting: [docs/MAILING-LIST.md](docs/MAILING-LIST.md).

**Sign-ups.** The site's form (`components/MailingListSignup.jsx`, `lib/mailingList.js`) posts first name, last name and email directly to the **SSAN Mailing List** Google Form, which saves them to its Google Sheet. The form's question IDs (`entry.…` numbers) are hard-coded in `lib/mailingList.js`; if a question is deleted and re-added in Google Forms, its number changes and the file must be updated. Google doesn't let the site read its reply, so the site can't confirm a save; it only knows the request was sent.

**Sending.** A Google Apps Script attached to that Sheet (repository copy: `docs/mailing-list/ListRelay.gs`) checks the SSAN Gmail every 5 minutes:

- An email to `ssanuboston+list@gmail.com` from an address in `ALLOWED_SENDERS` is copied to every subscriber, one email each, with formatting, pictures and attachments. The sender gets a confirmation with the count.
- Free Gmail allows about 100 emails a day. Bigger sends pause and continue by themselves; the **List send log** sheet prevents duplicates.
- Each email carries a personal **Unsubscribe** link. It opens a page (the same script deployed as a web app) with one confirm button, which marks the person in the Sheet's **Unsubscribed** column. The button exists because email security scanners open links before people do. Links are signed per address with a secret in the script's properties (`UNSUBSCRIBE_SECRET`).
- Replying "unsubscribe" also works.

**Things to know:**

- The live script in Apps Script has the real addresses and the web app URL (`UNSUBSCRIBE_PAGE`); the repository copy has placeholders. If you paste in a fresh copy, fill them back in.
- After changing the unsubscribe page code (`doGet`, `confirmUnsubscribe`), publish it: Deploy → Manage deployments → pencil → New version. Same URL.
- Mailchimp was used before, but access to that account was lost; that's why the list now runs through Google.

## 11. Hiding pages

Admin → Pages switches any page except Home and Admin off. A hidden page disappears from the menu, the footer and links on other pages (including its homepage section), and its address shows "This page isn't available right now." Admins still see it, with a banner.

How it works:

- `lib/sitePages.js` defines `SITE_PAGES` (slug, path, menu label, in menu order) and reads/writes the `site_pages` table.
- `PageVisibilityProvider` loads the hidden list once and caches it in the browser (`ssan-hidden-pages`) so pages don't flash.
- `PageGate` wraps each route in `App.jsx`; `PageLink` renders a link only if its page is visible (otherwise nothing, or plain text with `inline`).
- If the table is missing or unreadable, everything counts as visible.

**Always link to hideable pages with `<PageLink page="…">`, not `<Link>`**, so hiding a page never leaves a link to it.

## 12. Design system

The look is editorial, like a printed newsletter: warm paper background, serif headings, thin rules between sections, one accent colour. In December 2026 the site was deliberately cleaned of patterns that make sites look machine-generated. Keep it that way.

**Colours** (`App.css` `:root` and `editorial.css` `:root`):

| Token | Value | Use |
|---|---|---|
| `--brand` | `#8b0e13` maroon | Buttons, links, current nav item, small labels. The only accent. |
| `--brand-deep` | `#5c0a0e` | Full-width dark bands (Get Involved header, About welcome, Gazette band), hover |
| `--brand-gold` | `#d4a64a` | Accents on dark backgrounds only; never small text on light |
| `--ink` / `--ink-soft` / `--ink-muted` | `#1f1b1a` / `#4d4644` / `#6e6562` | Headings / body / secondary text |
| `--paper`, `--paper-white`, `--paper-deep` | `#faf6ef`, `#fffcf7`, `#f0e7d8` | Backgrounds |
| `--rule`, `--rule-strong` | `#ddd1bf`, ink | Hairline dividers |

**Type:** Source Serif 4 (headings), Public Sans (body), Noto Serif Gurmukhi (anything `lang="pa"`), loaded from Google Fonts in `index.html`. Display headings: tight line-height (about 1.02–1.1) and `letter-spacing: -0.025em`. Body text kept to about 60–65 characters wide (`--measure: 64ch`). Times and dates use `font-variant-numeric: tabular-nums`.

**Rules:**

- Headings are ink, not maroon. Maroon is for things you can click and for small labels.
- Separate sections with space and 1px rules, not boxes. No rounded cards, nested borders, or heavy drop shadows.
- Vary layouts: split two-column rows (heading left, text right), hairline lists, full-width bands. Avoid grids of identical cards.
- No small uppercase labels above every heading. Keep one only when it adds information (e.g. "Leadership · 2026–27", a Gurdwara's town).
- Corner radius 2–4px at most.
- Transitions 150–200ms, ease-out, on colour, border or opacity only. Nothing that moves, bounces, floats or zooms. `prefers-reduced-motion` turns transitions off.
- Sentence case for buttons and headings ("Get directions", not "Get Directions").
- Plain, concrete copy. No marketing filler ("seamless", "elevate", "unlock").
- No gradients, glows, glass effects, emoji or decorative icons.
- The cursor is a small maroon dot with a gold ring over clickable things (mouse and trackpad only). It is set in `editorial.css`; anything clickable should use `cursor: var(--cursor-link, pointer)`.
- Check every change at phone width (about 400px) and very wide screens.

**Class prefixes in `editorial.css`:** `ed-` shared, `hp-` homepage, `cal-` schedule, `dir-` E-Board, `gz-` Gazette, `about-` About, `ml-` mailing list. Get Involved styles are in `pages/Applications.css`; gallery in `pages/Gallery.css`; admin in `App.css` and `pages/admin/*.css`.

**Brand assets:** crest `public/ssan-logo.png` (also `ssan-logo-192.png`, favicons, `ssan-social-share.png` for link previews). Originals in `docs/brand/`.

## 13. Religious content

- **Do not use Ik Onkar (ੴ) or the Khanda as decoration** (backgrounds, bullets, dividers, icons, cursors). The Khanda appears only as part of the SSAN crest.
- **Gurbani is quoted only when its translation and Ang (page of Sri Guru Granth Sahib Ji) have been verified** by someone knowledgeable. This includes the Gurmukhi line on the crest: it is not used as site text until verified.
- Gurmukhi text must be marked `lang="pa"` so it uses the Gurmukhi font.
- Use respectful, accurate terms (Gurdwara, Gurpurab, kirtan, langar, seva, sangat). When unsure, ask a board member rather than guessing.

## 14. Working on the code

**Setup**

1. Install Node.js (version 22 is what the syncs use), npm and Git.
2. Clone the repository; run `npm install`.
3. Create `.env.local` (never committed) with `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Get the values from Vercel or Supabase → Project Settings → API.
4. `npm run dev` and open the printed address. This uses the live database, so admin actions locally change the real site.

**Before every push:** `npm run lint` and `npm run build` must both pass. Then check the change in the browser at desktop and phone widths.

**Pushing to `main` publishes to the live site.** For anything risky, push a branch first and check Vercel's preview link.

**Code conventions:**

- One data source per file in `src/lib/`; pages call those functions rather than Supabase directly (some older admin code doesn't, which is fine).
- Pages other than Home are lazy-loaded in `App.jsx`.
- External links from the database pass through `lib/externalUrls.js` (`safeExternalUrl`) so only `http(s)` links are used.
- Comments explain why, in plain sentences.
- The ESLint config includes the React hooks rules; `react-hooks/set-state-in-effect` will reject calling a state-setting function directly inside an effect.

## 15. Common tasks

**Add a public page**

1. Create `src/pages/NewPage.jsx`.
2. Add it to `SITE_PAGES` in `src/lib/sitePages.js` (this puts it in the menu and footer and Admin → Pages).
3. Add a lazy import and a `<Route>` wrapped in `<PageGate page="slug">` in `src/App.jsx`.
4. Add a row for its slug to `site_pages` in Supabase (`insert into public.site_pages (slug) values ('slug');`).
5. Add its title and description to `src/components/RouteMetadata.jsx`.
6. Add its URL to `public/sitemap.xml`.

**Change the Gurdwara list or schedules:** edit `src/data/gurdwaras.js` (coordinates are `[latitude, longitude]`).

**Change About or homepage text:** `src/pages/About.jsx`, `src/pages/Home.jsx`.

**Add an admin section:** create `src/pages/admin/XAdmin.jsx` and add it to the `sections` list in `src/pages/Admin.jsx`. Make sure the database policies allow the writes it needs; the admin screen hiding a button is not security.

**Add a database column:** write `docs/<NAME>.sql` (use `add column if not exists`, so it's safe to re-run), run it in Supabase before deploying code that needs it, update section 7.

**Change which calendar or Drive folder is mirrored:** share the new one with the service account, update `GOOGLE_CALENDAR_ID` or `DRIVE_FOLDER_ID` in GitHub secrets (and the folder link in `src/pages/admin/GalleryAdmin.jsx`). The next sync replaces the site's events or photos.

**Rotate a key:** Google key: Google Cloud → service account → Keys → new key → update the GitHub secret → delete the old key. Supabase secret key: regenerate in Supabase → update the GitHub secret.

**Something broke after a push:** promote the previous deployment in Vercel, then `git revert` the commit and push.

## 16. Rules for AI assistants

These come from how the site has been maintained so far. Follow them unless the maintainer explicitly says otherwise.

1. **Never ask for, accept, print, commit or store secrets**: the Supabase service-role/secret key, the Google service-account JSON key, passwords, or recovery codes. If the maintainer pastes one into the chat, tell them to rotate it. Secrets live only in GitHub Actions secrets, Vercel, and the password manager. `.env.local` holds only the two `VITE_` values.
2. **Ask before every commit and every push.** A push to `main` publishes the live site. Ask in a separate final paragraph that names what will be pushed, and push only after the maintainer says yes.
3. **Don't change security without saying so plainly**: RLS policies, grants, RPCs, Storage policies, Auth settings, `vercel.json`, DNS. Never weaken a policy to make an error go away. Database changes are SQL files the maintainer runs by hand; say exactly what to run and in what order relative to the deploy.
4. **Run `npm run lint` and `npm run build`** after changes, and check the result in a browser at desktop and phone width when the change is visual. Report what you checked and what you couldn't.
5. **Follow the design system (section 12) and the religious content rules (section 13).**
6. **Keep page hiding intact:** link to hideable pages with `PageLink`, wrap routes in `PageGate`, leave sections for hidden pages out of other pages.
7. **Respect the mirrors:** events come from Google Calendar and photos from Drive. Don't add ways to edit them in admin; the next sync would undo them.
8. **Treat members' personal information as private**: Member Archive workbooks, the mailing-list Sheet, emails. Don't send them to outside services or put them in the repository.
9. **Give the maintainer exact instructions** for anything they must do themselves (Supabase, Google, Vercel): which page, which button, what to paste where. Many maintainers are not developers.
10. **Update this handbook** when you change how something works.

## 17. Known quirks and history

- **README.md is older than this handbook.** It still describes the Excel schedule upload and admin photo uploads (both replaced by the Google syncs in December 2026) and a logo file named `nssa-logo.png` (now `ssan-logo.png`). Where they differ, this handbook is current.
- **Two CSS layers.** `App.css` (older) loads first and `editorial.css` second, overriding it. Some old rules in `App.css` are still live for the admin area. When restyling a public section, replace its old rules rather than adding another override.
- **Events from the old Excel upload** were removed by the first calendar sync. `replace_events` is unused.
- **`gallery_drive_imports`** is unused (from an earlier design where synced photos waited for approval).
- **The Member Archive "Coming soon" policy** lists officer UUIDs directly instead of using `admin_users`; update it when officers change.
- **The mailing-list sign-up can't confirm a save** (Google Forms doesn't allow it). If sign-ups stop arriving, check the `entry.` numbers in `lib/mailingList.js`.
- **The unsubscribe page shows a Google banner** ("created by a Google Apps Script user"); it can't be removed on a free account.
- **Scheduled syncs can pause** after 60 days without commits on a public repository.
- **Photos before December 2026** were uploaded by hand; a backup of those 32 photos with captions was saved on the previous maintainer's computer (`Downloads\SSAN gallery backup 2026-12-10`).
- **Pages can be hidden at handover.** Check Admin → Pages before assuming a page is broken.

## 18. Other documents

| File | For |
|---|---|
| [README.md](README.md) | Short project overview (partly out of date; see section 17) |
| [docs/ADMIN-GUIDE.md](docs/ADMIN-GUIDE.md) | Board members using `/admin` |
| [docs/CALENDAR-SYNC.md](docs/CALENDAR-SYNC.md) | Events sync in detail |
| [docs/GALLERY-DRIVE-SYNC.md](docs/GALLERY-DRIVE-SYNC.md) | Photo sync in detail |
| [docs/MAILING-LIST.md](docs/MAILING-LIST.md) | Mailing list setup and use |
| [docs/DEPLOYMENT-AND-OWNERSHIP.md](docs/DEPLOYMENT-AND-OWNERSHIP.md) | Deploys, rollback, officer transition checklist |
| [docs/BACKUP-CHECKLIST.md](docs/BACKUP-CHECKLIST.md) | What to back up each semester |
| [docs/SUPABASE-SECURITY-CHECKLIST.md](docs/SUPABASE-SECURITY-CHECKLIST.md) | Reviewing database security |
| [docs/MEMBER-ARCHIVE-VISIBILITY.md](docs/MEMBER-ARCHIVE-VISIBILITY.md) | The archive's Coming soon switch |
