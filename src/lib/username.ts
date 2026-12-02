// Usernames. Supabase logs in with an email, so a person who gives only a
// username gets a placeholder email made from it. The placeholder never
// receives mail: password reset by email works only for people who typed a real
// email, and the others ask the administrator.
//
// shortcut: the placeholder domain must be one Supabase accepts as an email
// domain. If sign-up with only a username is refused as "invalid email", set
// NEXT_PUBLIC_USERNAME_EMAIL_DOMAIN in Vercel to a domain that has mail
// records, or turn on custom SMTP in Supabase.
const domain = process.env.NEXT_PUBLIC_USERNAME_EMAIL_DOMAIN ?? "reserba-booking.vercel.app";

export const usernamePattern = /^[a-z0-9._]{3,20}$/;

export function cleanUsername(value: string) {
  return value.trim().toLowerCase();
}

export function placeholderEmail(username: string) {
  return `${username}@${domain}`;
}

export function isPlaceholderEmail(email: string) {
  return email.endsWith(`@${domain}`);
}
