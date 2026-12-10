#!/usr/bin/env node
/*
  Copies new photos from a Google Drive folder into the SSAN gallery.

  Each new image is resized to a web JPEG (EXIF/GPS metadata removed),
  uploaded to the Supabase "gallery" bucket, and added to gallery_photos
  and published straight away (set SYNC_REQUIRE_APPROVAL=1 to hold new
  photos for approval in Admin -> Gallery instead).
  Drive originals are only read, never changed.

  Runs from .github/workflows/sync-drive-photos.yml. Required environment:
    GOOGLE_SERVICE_ACCOUNT_JSON  full JSON key of the Drive service account
    DRIVE_FOLDER_ID              ID of the shared Drive folder
    SUPABASE_URL                 project URL
    SUPABASE_SERVICE_ROLE_KEY    secret key (bypasses RLS; never in the site)
  Optional:
    SYNC_MAX_PER_RUN             new photos per run (default 40)
    SYNC_DRY_RUN=1               list what would be imported, change nothing
    SYNC_REQUIRE_APPROVAL=1      import photos hidden until approved in admin

  See docs/GALLERY-DRIVE-SYNC.md.
*/

import { createSign } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'

const MAX_EDGE = 2000
const JPEG_QUALITY = 82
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
const requireApproval = process.env.SYNC_REQUIRE_APPROVAL === '1'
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

async function getImportedIds() {
  const { data, error } = await supabase
    .from('gallery_drive_imports')
    .select('drive_file_id')

  if (error) {
    if (error.code === '42P01' || /gallery_drive_imports/.test(error.message)) {
      throw new Error(
        'Table gallery_drive_imports is missing. Run docs/GALLERY-DRIVE-SYNC.sql in Supabase first.'
      )
    }
    if (/invalid api key|jwt/i.test(error.message)) {
      throw new Error(
        'Supabase rejected SUPABASE_SERVICE_ROLE_KEY. Paste the secret key ' +
        '(sb_secret_... or the legacy service_role key), not the publishable/anon key.'
      )
    }
    throw new Error(`Supabase error: ${error.message}`)
  }

  return new Set(data.map((row) => row.drive_file_id))
}

async function getNextDisplayOrder() {
  const { data, error } = await supabase
    .from('gallery_photos')
    .select('display_order')
    .order('display_order', { ascending: false, nullsFirst: false })
    .limit(1)

  if (error) throw error
  return (data[0]?.display_order ?? -1) + 1
}

function captionFrom(file) {
  const description = file.description?.trim()
  return description ? description.slice(0, 300) : null
}

async function importFile(token, file, displayOrder) {
  const original = await downloadImage(token, file)
  if (!original) {
    console.log(`  skip (preview not ready yet): ${file.name}`)
    return false
  }

  const jpeg = await sharp(original, { failOn: 'none' })
    .rotate() // apply EXIF orientation, then metadata is dropped
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
    .toBuffer()

  const path = `drive/${file.id}.jpg`

  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, jpeg, {
      contentType: 'image/jpeg',
      cacheControl: '31536000',
      upsert: true,
    })
  if (uploadError) throw uploadError

  const { data: { publicUrl } } = supabase.storage.from(BUCKET).getPublicUrl(path)

  const { error: insertError } = await supabase.from('gallery_photos').insert({
    image_url: publicUrl,
    image_path: path,
    caption: captionFrom(file),
    alt_text: null,
    display_order: displayOrder,
    is_published: !requireApproval,
    drive_file_id: file.id,
  })

  if (insertError) {
    await supabase.storage.from(BUCKET).remove([path])
    throw insertError
  }

  const { error: logError } = await supabase
    .from('gallery_drive_imports')
    .insert({ drive_file_id: file.id, file_name: file.name })
  if (logError) throw logError

  console.log(`  imported: ${file.name} (${Math.round(jpeg.length / 1024)} KB)`)
  return true
}

/* ---------- Main ---------- */

async function main() {
  console.log(`Supabase project: ${new URL(supabaseUrl).hostname}`)
  console.log(`Google account: ${serviceAccount.client_email}`)

  const token = await getGoogleAccessToken()
  const [{ files, folderCount, skipped }, importedIds] = await Promise.all([
    listFolderImages(token),
    getImportedIds(),
  ])

  const pending = files.filter((file) => !importedIds.has(file.id))
  console.log(
    `Drive folder: ${files.length} image(s) across ${folderCount} folder(s); ` +
    `${pending.length} not yet imported.`
  )
  const skippedNote = describeSkipped(skipped)
  if (skippedNote) console.log(skippedNote)

  if (pending.length === 0) return
  if (dryRun) {
    pending.forEach((file) => console.log(`  would import: ${file.name} (${file.mimeType})`))
    return
  }

  const batch = pending.slice(0, maxPerRun)
  let order = await getNextDisplayOrder()
  let imported = 0
  let failed = 0

  for (const file of batch) {
    try {
      if (await importFile(token, file, order)) {
        imported += 1
        order += 1
      }
    } catch (error) {
      failed += 1
      console.error(`  FAILED: ${file.name}: ${error.message}`)
    }
  }

  console.log(
    `Done: ${imported} imported` +
    (requireApproval ? ' and waiting for approval in Admin -> Gallery' : ' and published to the gallery') +
    (failed ? `, ${failed} failed (retried next run)` : '') +
    (pending.length > batch.length ? `; ${pending.length - batch.length} left for later runs.` : '.')
  )

  if (failed > 0 && imported === 0) process.exitCode = 1
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
