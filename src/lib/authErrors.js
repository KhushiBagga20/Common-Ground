/* Supabase Auth errors, in plain words. Matches on the error code, then the message. */
const BY_CODE = {
  invalid_credentials: "That email and password don't match. Try again, or email yourself a sign-in link.",
  email_not_confirmed: 'Confirm your email first: open the link we sent you.',
  user_already_exists: 'There’s already an account with that email. Log in instead.',
  email_exists: 'There’s already an account with that email. Log in instead.',
  otp_disabled: 'There’s no account with that email yet. Create one first.',
  signup_disabled: 'New sign-ups are switched off right now.',
  over_email_send_rate_limit: 'Too many emails just now. Wait a minute and try again.',
  over_request_rate_limit: 'Too many tries just now. Wait a minute and try again.',
  email_address_invalid: 'That email address doesn’t look right.',
  email_address_not_authorized:
    'We couldn’t email that address. Supabase’s built-in email only reaches the project’s team, so the site owner needs to turn off email confirmation or set up SMTP.',
  weak_password: 'Pick a stronger password: at least 8 characters, ideally a mix of letters and numbers.',
  same_password: 'That’s already your password.',
  otp_expired: 'That email link has expired or was already used. Ask for a new one.',
};

const BY_MESSAGE = [
  [/invalid login credentials/i, BY_CODE.invalid_credentials],
  [/email not confirmed/i, BY_CODE.email_not_confirmed],
  [/already registered/i, BY_CODE.user_already_exists],
  [/signups not allowed for otp/i, BY_CODE.otp_disabled],
  [/rate limit/i, BY_CODE.over_email_send_rate_limit],
  [/failed to fetch|network/i, 'Can’t reach the server. Check your connection and try again.'],
];

export function authMessage(error) {
  if (!error) return '';
  if (error.code && BY_CODE[error.code]) return BY_CODE[error.code];
  const match = BY_MESSAGE.find(([pattern]) => pattern.test(error.message ?? ''));
  return match ? match[1] : (error.message || 'Something went wrong. Please try again.');
}

/** Sign-in links that failed come back with the reason in the URL */
export function readAuthErrorFromUrl() {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const search = new URLSearchParams(window.location.search);
  const code = params.get('error_code') ?? search.get('error_code');
  const description = params.get('error_description') ?? search.get('error_description');
  if (!code && !description) return null;
  return { code, message: description?.replace(/\+/g, ' ') ?? '' };
}
