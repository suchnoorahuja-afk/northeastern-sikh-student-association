#!/usr/bin/env node
/*
  Makes the SSAN website gallery mirror a Google Drive folder.

  Each run: photos in the folder (and its subfolders) that are not on the
  site are resized to web JPEGs (EXIF/GPS metadata removed), uploaded to the
  Supabase "gallery" bucket with a small grid thumbnail (drive/thumbs/) and
  published; gallery photos that are not in
  the folder, including any uploaded by hand, are deleted. Photos are
  ordered newest upload first. Drive originals are only read, never changed.

  Runs from .github/workflows/sync-drive-photos.yml. Required environment:
    GOOGLE_SERVICE_ACCOUNT_JSON  full JSON key of the Drive service account
    DRIVE_FOLDER_ID              ID of the shared Drive folder
    SUPABASE_URL                 project URL
    SUPABASE_SERVICE_ROLE_KEY    secret key (bypasses RLS; never in the site)
  Optional:
    SYNC_MAX_PER_RUN             new photos per run (default 40)
    SYNC_DRY_RUN=1               list what would change, change nothing
    SYNC_ALLOW_EMPTY=1           let an empty folder clear the whole gallery

  See docs/GALLERY-DRIVE-SYNC.md.
*/

import { createSign } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const MAX_EDGE = 2000
const JPEG_QUALITY = 82
// Grid tiles (homepage strip, gallery page, admin) load this smaller copy.
// The site derives its URL from the photo's, so keep the two paths in step
// with thumbnailUrl() in src/lib/gallery.js.
const THUMB_EDGE = 800
const THUMB_QUALITY = 78
const THUMB_DIR = 'drive/thumbs'
const BUCKET = 'gallery'

// Formats sharp can decode directly. Anything else (HEIC/HEIF from
// iPhones, RAW, etc.) uses the JPEG preview Google Drive renders.
const DIRECT_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
  'image/tiff',
])

function requireEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    console.error(`Missing required environment variable ${name}.`)
    process.exit(1)
  }
  return value
}

const dryRun = process.env.SYNC_DRY_RUN === '1'
const maxPerRun = Number(process.env.SYNC_MAX_PER_RUN) || 40
const allowEmpty = process.env.SYNC_ALLOW_EMPTY === '1'
const folderId = requireEnv('DRIVE_FOLDER_ID')
const serviceAccount = parseServiceAccount(requireEnv('GOOGLE_SERVICE_ACCOUNT_JSON'))
const supabaseUrl = normalizeSupabaseUrl(requireEnv('SUPABASE_URL'))
const supabase = createClient(
  supabaseUrl,
  requireEnv('SUPABASE_SERVICE_ROLE_KEY'),
  { auth: { persistSession: false, autoRefreshToken: false } }
)

// Accept the project URL with extra paths (".../rest/v1/") or the dashboard
// address (supabase.com/dashboard/project/<ref>); the client needs the bare
// origin, e.g. https://abcd.supabase.co.
function normalizeSupabaseUrl(raw) {
  let url
  try {
    url = new URL(raw.includes('://') ? raw : `https://${raw}`)
  } catch {
    console.error('SUPABASE_URL is not a valid address. Use the Project URL, e.g. https://abcd.supabase.co')
    process.exit(1)
  }

  const dashboardRef = url.pathname.match(/\/project\/([a-z0-9]{20})/i)
  if (url.hostname.endsWith('supabase.com') && dashboardRef) {
    return `https://${dashboardRef[1].toLowerCase()}.supabase.co`
  }

  if (url.hostname.endsWith('supabase.com')) {
    console.error(
      'SUPABASE_URL points at the Supabase website, not your project. ' +
      'Use the Project URL from Project Settings -> Data API, e.g. https://abcd.supabase.co'
    )
    process.exit(1)
  }

  return url.origin
}

function parseServiceAccount(raw) {
  try {
    const parsed = JSON.parse(raw)
    if (!parsed.client_email || !parsed.private_key) throw new Error('fields missing')
    return parsed
  } catch {
    console.error(
      'GOOGLE_SERVICE_ACCOUNT_JSON is not a valid service account key. ' +
      'Paste the entire contents of the downloaded .json file into the secret.'
    )
    process.exit(1)
  }
}

/* ---------- Google auth (service account JWT -> access token) ---------- */

function base64url(input) {
  return Buffer.from(input).toString('base64url')
}

async function getGoogleAccessToken() {
  const now = Math.floor(Date.now() / 1000)
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claims = base64url(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/drive.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }))
  const signer = createSign('RSA-SHA256')
  signer.update(`${header}.${claims}`)
  const signature = signer.sign(serviceAccount.private_key, 'base64url')

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  })

  if (!response.ok) {
    throw new Error(`Google sign-in failed (${response.status}): ${await response.text()}`)
  }

  return (await response.json()).access_token
}

/* ---------- Google Drive ---------- */

async function driveFetch(token, url) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) {
    const body = await response.text()
    if (response.status === 404) {
      throw new Error(
        'Drive folder not found. Check DRIVE_FOLDER_ID, and that the folder is shared ' +
        `with ${serviceAccount.client_email}.`
      )
    }
    throw new Error(`Drive request failed (${response.status}): ${body}`)
  }
  return response
}

const FOLDER_TYPE = 'application/vnd.google-apps.folder'
const SHORTCUT_TYPE = 'application/vnd.google-apps.shortcut'
const FILE_FIELDS = 'id, name, mimeType, description, createdTime, thumbnailLink'
const MAX_FOLDER_DEPTH = 8

async function listChildren(token, parentId) {
  const children = []
  let pageToken = ''

  do {
    const params = new URLSearchParams({
      q: `'${parentId}' in parents and trashed = false`,
      fields: `nextPageToken, files(${FILE_FIELDS}, shortcutDetails)`,
      pageSize: '200',
      supportsAllDrives: 'true',
      includeItemsFromAllDrives: 'true',
    })
    if (pageToken) params.set('pageToken', pageToken)

    const response = await driveFetch(
      token,
      `https://www.googleapis.com/drive/v3/files?${params}`
    )
    const data = await response.json()
    children.push(...(data.files || []))
    pageToken = data.nextPageToken || ''
  } while (pageToken)

  return children
}

async function getFile(token, fileId) {
  const params = new URLSearchParams({ fields: FILE_FIELDS, supportsAllDrives: 'true' })
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?${params}`,
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return response.ok ? response.json() : null
}

// Every image in the folder, its subfolders (any depth), and anything a
// shortcut in them points to. Also counts what was skipped and why.
async function listFolderImages(token) {
  const images = new Map()
  const visitedFolders = new Set()
  const skipped = { videos: 0, other: 0, unreadableShortcuts: 0, tooDeep: 0 }

  async function walk(folder, depth) {
    if (visitedFolders.has(folder)) return
    if (depth > MAX_FOLDER_DEPTH) {
      skipped.tooDeep += 1
      return
    }
    visitedFolders.add(folder)

    for (const item of await listChildren(token, folder)) {
      let file = item

      if (item.mimeType === SHORTCUT_TYPE) {
        const targetId = item.shortcutDetails?.targetId
        const targetType = item.shortcutDetails?.targetMimeType || ''
        if (targetType === FOLDER_TYPE) {
          await walk(targetId, depth + 1)
          continue
        }
        if (!targetType.startsWith('image/')) {
          classifySkip(targetType)
          continue
        }
        file = targetId && await getFile(token, targetId)
        if (!file) {
          // The shortcut points at a file not shared with the sync account.
          skipped.unreadableShortcuts += 1
          continue
        }
      }

      if (file.mimeType === FOLDER_TYPE) {
        await walk(file.id, depth + 1)
      } else if (file.mimeType?.startsWith('image/')) {
        images.set(file.id, file)
      } else {
        classifySkip(file.mimeType)
      }
    }
  }

  function classifySkip(mimeType = '') {
    if (mimeType.startsWith('video/')) skipped.videos += 1
    else skipped.other += 1
  }

  await walk(folderId, 0)

  const sorted = [...images.values()].sort((a, b) =>
    String(a.createdTime).localeCompare(String(b.createdTime))
  )

  return { files: sorted, folderCount: visitedFolders.size, skipped }
}

function describeSkipped(skipped) {
  const parts = []
  if (skipped.videos) parts.push(`${skipped.videos} video(s)`)
  if (skipped.other) parts.push(`${skipped.other} non-image file(s)`)
  if (skipped.unreadableShortcuts) {
    parts.push(
      `${skipped.unreadableShortcuts} shortcut(s) to files not shared with ` +
      `${serviceAccount.client_email}`
    )
  }
  if (skipped.tooDeep) parts.push(`${skipped.tooDeep} folder(s) nested too deeply`)
  return parts.length ? `Skipped: ${parts.join(', ')}.` : ''
}

async function downloadImage(token, file) {
  if (DIRECT_TYPES.has(file.mimeType)) {
    const response = await driveFetch(
      token,
      `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media&supportsAllDrives=true`
    )
    return Buffer.from(await response.arrayBuffer())
  }

  if (!file.thumbnailLink) {
    // Drive renders previews shortly after upload; try again next run.
    return null
  }

  // Ask Drive for a large JPEG rendering instead of the default 220px.
  const previewUrl = file.thumbnailLink.replace(/=s\d+(-[a-z0-9-]+)?$/i, `=s${MAX_EDGE}`)
  const response = await driveFetch(token, previewUrl)
  return Buffer.from(await response.arrayBuffer())
}


/* ---------- Supabase ---------- */

function supabaseError(error) {
  if (/invalid api key|jwt/i.test(error.message)) {
    return new Error(
      'Supabase rejected SUPABASE_SERVICE_ROLE_KEY. Paste the secret key ' +
      '(sb_secret_... or the legacy service_role key), not the publishable/anon key.'
    )
  }
  if (/drive_file_id|is_published/.test(error.message)) {
    return new Error(
      'The gallery table is missing the sync columns. Run docs/GALLERY-DRIVE-SYNC.sql in Supabase first.'
    )
  }
  return new Error(`Supabase error: ${error.message}`)
}

async function getGalleryRows() {
  const { data, error } = await supabase
    .from('gallery_photos')
    .select('id, image_path, caption, display_order, is_published, drive_file_id')
  if (error) throw supabaseError(error)
  return data
}

function captionFrom(file) {
  const description = file.description?.trim()
  return description ? description.slice(0, 300) : null
}

function thumbPath(driveId) {
  return `${THUMB_DIR}/${driveId}.jpg`
}

function webJpeg(original, edge, quality) {
  return sharp(original, { failOn: 'none' })
    .rotate() // apply EXIF orientation, then metadata is dropped
    .resize({ width: edge, height: edge, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality, mozjpeg: true })
    .toBuffer()
}

async function uploadJpeg(path, buffer) {
  const { error } = await supabase.storage.from(BUCKET).upload(path, buffer, {
    contentType: 'image/jpeg',
    cacheControl: '31536000',
    upsert: true,
  })
  if (error) throw error
}

async function listThumbIds() {
  const ids = new Set()
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage.from(BUCKET).list(THUMB_DIR, { limit: 1000, offset })
    if (error) throw supabaseError(error)
    data.forEach((item) => ids.add(item.name.replace(/\.jpg$/, '')))
    if (data.length < 1000) return ids
  }
}

// Photos synced before thumbnails existed get one on the next run.
async function addThumbnail(token, file) {
  const original = await downloadImage(token, file)
  if (!original) return false
  await uploadJpeg(thumbPath(file.id), await webJpeg(original, THUMB_EDGE, THUMB_QUALITY))
  return true
}

async function importFile(token, file, displayOrder) {
  const original = await downloadImage(token, file)
  if (!original) {
    console.log(`  skip (preview not ready yet, next run): ${file.name}`)
    return false
  }

  const jpeg = await webJpeg(original, MAX_EDGE, JPEG_QUALITY)
  const path = `drive/${file.id}.jpg`
  await uploadJpeg(path, jpeg)
  await uploadJpeg(thumbPath(file.id), await webJpeg(original, THUMB_EDGE, THUMB_QUALITY))

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(path)

  const { error: insertError } = await supabase.from('gallery_photos').insert({
    image_url: publicUrl,
    image_path: path,
    caption: captionFrom(file),
    alt_text: null,
    display_order: displayOrder,
    is_published: true,
    drive_file_id: file.id,
  })

  if (insertError) {
    await supabase.storage.from(BUCKET).remove([path, thumbPath(file.id)])
    throw supabaseError(insertError)
  }

  console.log(`  added: ${file.name} (${Math.round(jpeg.length / 1024)} KB)`)
  return true
}

async function removeRows(rows) {
  const ids = rows.map((row) => row.id)
  const { error } = await supabase.from('gallery_photos').delete().in('id', ids)
  if (error) throw supabaseError(error)

  const paths = rows.flatMap((row) => [
    row.image_path,
    row.drive_file_id && thumbPath(row.drive_file_id),
  ]).filter(Boolean)
  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage.from(BUCKET).remove(paths)
    if (storageError) {
      console.error(`  Removed from gallery, but stored files could not be deleted: ${storageError.message}`)
    }
  }
}

/* ---------- Main: make the gallery mirror the Drive folder ---------- */

async function main() {
  console.log(`Supabase project: ${new URL(supabaseUrl).hostname}`)
  console.log(`Google account: ${serviceAccount.client_email}`)

  const token = await getGoogleAccessToken()
  const [{ files, folderCount, skipped }, rows, thumbIds] = await Promise.all([
    listFolderImages(token),
    getGalleryRows(),
    listThumbIds(),
  ])

  // Newest upload first: it leads the gallery and becomes the homepage cover.
  files.sort((a, b) => String(b.createdTime).localeCompare(String(a.createdTime)))
  const position = new Map(files.map((file, index) => [file.id, index]))

  const rowByDriveId = new Map()
  const toRemove = []
  for (const row of rows) {
    if (!row.drive_file_id || !position.has(row.drive_file_id) || rowByDriveId.has(row.drive_file_id)) {
      toRemove.push(row) // not from Drive, no longer in Drive, or a duplicate
    } else {
      rowByDriveId.set(row.drive_file_id, row)
    }
  }
  const toAdd = files.filter((file) => !rowByDriveId.has(file.id))
  const needThumbs = files.filter((file) => rowByDriveId.has(file.id) && !thumbIds.has(file.id))

  console.log(
    `Drive folder: ${files.length} image(s) across ${folderCount} folder(s). ` +
    `Gallery: ${rows.length} photo(s). To add: ${toAdd.length}. To remove: ${toRemove.length}.`
  )
  const skippedNote = describeSkipped(skipped)
  if (skippedNote) console.log(skippedNote)

  // Safety: an empty listing usually means the folder was unshared or the
  // folder ID changed, not that every photo should come down.
  if (files.length === 0 && rows.length > 0 && !allowEmpty) {
    console.error(
      'The Drive folder looks empty, so nothing was removed. If you really want an empty ' +
      'gallery, run the workflow with "Allow an empty folder to clear the gallery" ticked.'
    )
    process.exitCode = 1
    return
  }

  if (dryRun) {
    toAdd.forEach((file) => console.log(`  would add: ${file.name} (${file.mimeType})`))
    toRemove.forEach((row) => console.log(`  would remove: ${row.image_path || `row ${row.id}`}`))
    if (needThumbs.length) console.log(`  would add thumbnails for ${needThumbs.length} existing photo(s)`)
    return
  }

  // 1. Add first, so the gallery is never briefly empty.
  let added = 0
  let failed = 0
  for (const file of toAdd.slice(0, maxPerRun)) {
    try {
      if (await importFile(token, file, position.get(file.id))) added += 1
    } catch (error) {
      failed += 1
      console.error(`  FAILED: ${file.name}: ${error.message}`)
    }
  }

  // 2. Remove what is no longer in Drive.
  if (toRemove.length > 0) {
    await removeRows(toRemove)
    console.log(`  removed: ${toRemove.length} photo(s) not in the Drive folder`)
  }

  // 3. Thumbnails for photos synced before thumbnails existed.
  let thumbed = 0
  for (const file of needThumbs.slice(0, maxPerRun)) {
    try {
      if (await addThumbnail(token, file)) thumbed += 1
    } catch (error) {
      failed += 1
      console.error(`  FAILED thumbnail for ${file.name}: ${error.message}`)
    }
  }
  if (thumbed) console.log(`  thumbnails added: ${thumbed}`)

  // 4. Keep existing photos published, in Drive order, with Drive captions.
  let updated = 0
  for (const [driveId, row] of rowByDriveId) {
    const file = files[position.get(driveId)]
    const changes = {}
    if (row.display_order !== position.get(driveId)) changes.display_order = position.get(driveId)
    if (row.is_published !== true) changes.is_published = true
    if ((row.caption || null) !== captionFrom(file)) changes.caption = captionFrom(file)
    if (Object.keys(changes).length === 0) continue

    const { error } = await supabase.from('gallery_photos').update(changes).eq('id', row.id)
    if (error) {
      failed += 1
      console.error(`  FAILED to update ${file.name}: ${error.message}`)
    } else {
      updated += 1
    }
  }

  const left = toAdd.length - Math.min(toAdd.length, maxPerRun)
  console.log(
    `Done: ${added} added, ${toRemove.length} removed, ${updated} updated` +
    (failed ? `, ${failed} failed (retried next run)` : '') +
    (left ? `; ${left} more to add on later runs.` : '.')
  )

  if (failed > 0 && added === 0 && updated === 0 && thumbed === 0 && toRemove.length === 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
