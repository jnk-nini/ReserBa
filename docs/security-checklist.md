# Security checklist (launch check, Nov 19, 2026)

Checked: the code on this branch, all git history, and a local copy of the database built from
`supabase/migrations`. The live Supabase project and the live site could not be reached from the
checking machine. For the live database, run `supabase/tests/security_check.sql` (read-only).

✅ = done · ⚠️ = partly done, needs a decision · 🔧 = fixed in this check

## Security items

| # | Item | Result | Notes |
|---|---|---|---|
| 1 | Hash all passwords | ✅ | Supabase Auth stores passwords hashed. The app never stores them. **Dashboard:** set the minimum password length to 8 (the form asks for 8, but Supabase's own minimum is lower). Leaked-password protection is only on Supabase's Pro plan, so it cannot be turned on for this Free project; the Security Advisor will keep showing that warning. |
| 2 | Force HTTPS | ✅ 🔧 | Vercel sends HTTP to HTTPS. Added a `Strict-Transport-Security` header so browsers always use HTTPS. |
| 3 | Block XSS | ✅ | No raw HTML anywhere (`dangerouslySetInnerHTML` is not used); React shows user text as plain text. All links point inside the site. Excel export escapes formula-like text (T36). Added `X-Frame-Options: DENY` against click-jacking. |
| 4 | Rate-limit login | ✅ 🔧 | Supabase limits sign-ins to 30 per 5 minutes **per IP**. Login used to run on the Vercel server, so everyone shared Vercel's one address and one limit. It now runs in the browser, so each person has their own limit. Checked with a fake login server: wrong password and the 429 "too many attempts" message both show. Not checked: the real post-login redirect. The per-account limit (5 per 15 minutes) is not possible in Supabase; add CAPTCHA if that is needed. |
| 5 | Session cookies HttpOnly and Secure | ⚠️ 🔧 | **Secure: fixed** (checked: the cookie now says `Secure; SameSite=lax`). **HttpOnly: not set, on purpose.** Supabase's SSR library needs the browser to read the cookie, and the upload and calendar code use it. Making it HttpOnly would mean moving those to the server. Item 3 is what protects the cookie. |
| 6 | Limit uploads by type and size | ✅ | JPG, PNG, PDF only; 5 MB; checked in the browser **and** by the storage buckets. Buckets are private, each user can only upload into their own folder, and files open through links that expire in 5 minutes. |
| 7 | Turn off debug mode | ✅ | Production build, no `console.log`, raw database errors are replaced with plain messages. Remove `/check` (a week-1 setup page) from the public pages before launch. |
| 8 | Delete unused packages | ✅ 🔧 | Removed `temporal-polyfill` (not used). `npm audit`: no high-severity problems; 9 moderate ones, in lint tools (not shipped) and in `uuid` code that ExcelJS does not call. Next.js 16.4.5 has the Nov 3, 2026 security fixes. |
| 9 | Scan git history for leaked keys | ✅ | All 73 commits on all branches scanned for Supabase keys, JWTs, database URLs with passwords, private keys, GitHub/AWS/OpenAI tokens. Only match: the `postgres:password@localhost` example in a test comment. No `.env` file was ever committed. (A pattern scan with git, not the gitleaks tool.) |
| 10 | Keep API keys on the server only | ✅ | No secret or service_role key exists anywhere in the code. Only the public anon key is used, which is meant to be public; the database rules protect the data. Supabase plans to retire the old anon keys by the end of 2026: switch to the new publishable key (`sb_publishable_…`) in Vercel soon. |
| 11 | Database access rules (RLS) | ✅ | RLS is on for all 9 tables. Logged-out visitors have no table access. Residents see only their own rows; guards cannot change anything; only admins write amenities, equipment, blocked dates, payments, ledger. All 13 extra-rights functions have a fixed `search_path` and cannot be called while logged out. 129 of 129 rule tests pass. |
| 12 | Recheck prices on the server | ✅ | The database computes the fee and deposit on every booking, overwrites any fee sent by the browser (test F05), and refuses fee or time edits afterwards. |

## Not in the checklist, but found

- 🔧 **Pending requests no longer hold a slot forever** (Dec 2): a resident's request with no payment proof is cancelled after 48 hours. Still open: a cap on how many pending requests one resident can have.
- **Dashboard tasks from `docs/project-status.md`** still to do: Site URL and redirect URLs, email
  (SMTP or confirmation off), Vercel Deployment Protection off, minimum password length 8, and
  the unknown `rls_auto_enable` function (the security check SQL flags it).

## Usernames (Dec 2)

- People log in with a username (or an email). The email is optional at sign-up.
- **Known trade-off:** the login form asks the database which email belongs to a username, before anyone is signed in. So anyone who knows a username can learn the email behind it. Usernames are not shown to other residents, and people who gave no email have only a placeholder. If this matters, tell residents not to use a private email, or switch to username-only accounts.
- Reserved names (`admin`, `guard`, `staff`, `support`, `root`, `reserba`, `hoa`) cannot be chosen at sign-up, so nobody can pose as the HOA. Only an administrator can change a username, except that a person with no username (an account from before usernames) can choose one once.
- Password reset by email works only for people who gave a real email. The others ask an administrator.

## Lock, password reset, and guard duty (Dec 2)

- Lock and password reset are administrator-only database functions. They are refused for administrators and for your own account, end the person's sessions, and are written to the audit log. A locked flag cannot be changed by a plain update from anyone.
- The reset function writes the password hash into Supabase's own `auth.users` table, in the same bcrypt form Supabase uses. It runs inside the database with the function owner's rights, so keep administrator accounts few and trusted.
- A locked person's already-issued access token can still work for up to an hour in direct API calls (row-level security still limits it to their own rows). The app signs them out at once.
- The on-duty guard's name and start time are visible to every signed-in person. Nothing else about the guard is shared.

## Delete my account (Dec 3)

- A resident or guard deletes their account on the Settings page. The app first removes their uploaded files through the Storage API, then the database removes the name, email, username, contact number, address, avatar and proof of residency, empties and bans the login, and ends sessions. Bookings, payments, ledger and audit rows stay, as "Deleted user".
- Refused for administrators and while an approved reservation has not ended. Waiting requests are cancelled.
- The login row stays as an empty banned shell, because other tables point to it. The email and username become free to use again.
- Payment-proof files are deleted too; the payment rows keep their (now empty) file path.

## Related checks

| Area | Result |
|---|---|
| AI/API cost protection | Not needed: the app calls no paid API. |
| Privacy consent | ✅ Required checkbox at sign-up; the database refuses a sign-up without it and stores `consent_at`. Proof of residency asks for a bill, title, or lease, not a government ID. |
| Privacy notice, terms, deletion | 🔧 Drafts added at `/privacy` and `/terms` (linked from the first page and the sign-up consent). Residents and guards can delete their own account on the Settings page (migration 18); see below. **Before real residents:** the HOA adds the name and email of its data protection contact, and the adviser checks the text against RA 10173. |
| Cookie consent | Not needed for now: the only cookie is the login cookie, and there is no tracking or analytics. |
| Refund policy | The system does not record deposit refunds (decided Nov 8). The HOA should write its refund rule and show it on the booking page. |
| Accessibility | ✅ Public pages (home, login, sign-up, forgot password): 0 automated WCAG A/AA problems (axe), light and dark, phone width; keyboard reaches every field. Signed-in pages were not scanned (they need a real login). |
| Payments and full flow | Database payment rules pass (resident submits, only admin records, no deleting, voiding updates the ledger). The full flow still needs one run on real phones with the live project. |
