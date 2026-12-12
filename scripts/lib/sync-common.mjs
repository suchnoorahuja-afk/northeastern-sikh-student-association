// Shared by the GitHub Actions sync scripts (sync-drive-photos.mjs and
// sync-calendar-events.mjs): environment checks, Google service-account
// sign-in, and the Supabase admin client.

import { createSign } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

export function requireEnv(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    console.error(`Missing required environment variable ${name}.`)
    process.exit(1)
  }
  return value
}

// Accept the project URL with extra paths (".../rest/v1/") or the dashboard
// address (supabase.com/dashboard/project/<ref>); the client needs the bare
// origin, e.g. https://abcd.supabase.co.
export function normalizeSupabaseUrl(raw) {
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

// Service-role client: bypasses row-level security, so it only ever runs in
// GitHub Actions with the key from repository secrets.
export function createAdminClient() {
  const url = normalizeSupabaseUrl(requireEnv('SUPABASE_URL'))
  const client = createClient(url, requireEnv('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return { supabase: client, supabaseUrl: url }
}

export function readServiceAccount() {
  const raw = requireEnv('GOOGLE_SERVICE_ACCOUNT_JSON')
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

// Service account JWT -> short-lived Google access token for one scope.
export async function getGoogleAccessToken(serviceAccount, scope) {
  const now = Math.floor(Date.now() / 1000)
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const header = encode({ alg: 'RS256', typ: 'JWT' })
  const claims = encode({
    iss: serviceAccount.client_email,
    scope,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })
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

export function supabaseKeyError(error) {
  if (/invalid api key|jwt/i.test(error.message)) {
    return new Error(
      'Supabase rejected SUPABASE_SERVICE_ROLE_KEY. Paste the secret key ' +
      '(sb_secret_... or the legacy service_role key), not the publishable/anon key.'
    )
  }
  return null
}
