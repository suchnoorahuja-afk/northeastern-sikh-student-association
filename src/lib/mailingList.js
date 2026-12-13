// The SSAN Mailing List Google Form. The website's sign-up box sends its
// answers straight to the form, so they land in the form's Google Sheet.
// The entry numbers belong to the form's questions: if a question is
// deleted and re-added in Google Forms it gets a new number, and this file
// must be updated (open the form, view source, search for "entry.").
const FORM_ID = '1FAIpQLSeIgVhEUAov7Z-1U8kHPFOiZQ3lK1WxVwSOJS3hcz-u_trqtQ'

export const MAILING_LIST_FORM_URL = `https://docs.google.com/forms/d/e/${FORM_ID}/viewform`
const FORM_RESPONSE_URL = `https://docs.google.com/forms/d/e/${FORM_ID}/formResponse`

const ENTRY = {
  firstName: 'entry.1456198367',
  lastName: 'entry.2026068312',
  email: 'entry.1092045454',
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value).trim())
}

// Google does not let other sites read its reply ("no-cors"), so this
// resolves once the answers are sent and rejects only if they could not be
// sent at all (for example, no internet connection).
export async function joinMailingList({ firstName, lastName, email }) {
  const body = new URLSearchParams({
    [ENTRY.firstName]: firstName.trim(),
    [ENTRY.lastName]: lastName.trim(),
    [ENTRY.email]: email.trim(),
  })

  await fetch(FORM_RESPONSE_URL, { method: 'POST', mode: 'no-cors', body })
}
