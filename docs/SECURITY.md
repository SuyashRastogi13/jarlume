# Security notes

What protects people's data in Jarlume, and what is still left to do.

## In place

- **Passwords** are hashed with BCrypt, never stored or logged. 8 to 72 characters, with a letter and a number. New ones that are in the lists of leaked passwords (Have I Been Pwned) are refused; only the first 5 characters of the hash are sent there. If that service is away, the password is accepted.
- **Sign-in tokens (JWT)** last a day, or 30 days with "Keep me signed in". Changing or resetting the password signs out every other device. "Sign out everywhere" on the account page ends every sign-in at once, and each device then removes its copy the next time it opens Jarlume with internet.
- **Everyone sees only their own data**: every query uses the account from the token, never a number sent by the browser.
- **On a shared computer**: without "Keep me signed in" everything goes when the browser closes, and signing out removes that person's copy from the browser.
- **Signing in with Google** uses a code that works once, tied to the browser that asked for it (state and PKCE), and no script of Google's runs on the site. If a Gmail or Google Workspace email already has an account, Google opens it and the old password and sign-ins stop working, in case somebody else had made that account. For any other address, the password is asked for once before the two are joined.
- **The offline copy** (`sw.js`) holds only the website's own files and fonts. Requests under `/api` never go through it.
- **Password reset**: a random one-time link, 30 minutes long, of which only a hash is stored. The reply is the same whether the email has an account or not.
- **New emails are checked**: the account is made only after a 6-digit code from the email is typed. It works for 30 minutes, for 5 tries, and only in the browser that asked for it. Only hashes are stored, and at most 5 codes go to one address in an hour.
- **Error alerts** to the owner name the kind of error and the line of code, never anybody's email or figures.
- **Rate limits** on wrong passwords (also when changing the password or deleting the account), sign-ups, sign-ins, reset requests, share pictures and PDFs. A try is counted before it is checked, so many at the same moment count too. The limits per network use the address Cloudflare reports, not one the caller can write. Kept in memory, so a restart resets them.
- **Overloading and filling up**: a very big save or load waits until at most one other is running, one account can do three at once and 1,200 saves an hour, shared budgets have limits on changes and entries, and sign-up codes stop at 120 a day so that password resets still go out.
- **The email with the sign-up code** repeats the typed name only if it looks like a name, so the form can't be used to send strangers a message or a link.
- **Shared links** hold only a month's totals, behind a random 20-character address, and stop working when removed. Search engines are asked to stay away.
- **Shared budgets** show the people in them each other's names, never emails or anything from their own accounts. To anyone else the budget does not exist. Invitation links are random, work for 7 days, and stop when a new one is made or someone is removed.
- **Unsubscribe links** are signed, so nobody can switch off someone else's emails.
- **Input checks** on everything sent to the server; unknown fields, very large requests and numbers with far too many digits are refused.
- **Headers**: a Content Security Policy (scripts only from this site, no framing), HSTS, no sniffing, no referrer to other sites.
- **Errors** never show stack traces. Of the server's own pages only `/actuator/health` is public. The API docs at `/docs` show the addresses, which are in the public code anyway, and no data.
- **The database** is reached over an encrypted connection, and its certificate is checked.
- **Secrets** come from environment variables only. The Docker image does not run as root.
- **Checked by tools**: GitHub's CodeQL reads the code on every push and once a week. On 29 December 2026 the code and a local copy were also checked with Gitleaks, FindSecBugs, Schemathesis, sqlmap, Wapiti and the OSV list of known weaknesses.
- **Two CodeQL warnings are expected.** CSRF protection is off because there are no cookies: the sign-in token goes in a header that another website can't send. SHA-1 is used only to ask Have I Been Pwned about a password, because its lists use it; passwords are stored with BCrypt.

## Known limits

- Accounts made before 29 December 2026 never had their email checked. The owner of an address can take such an account over with "Forgot your password?".
- Sign-up says when an address already has an account.
- Someone can lock an address out for 15 minutes by typing wrong passwords on purpose.
- The sign-in token is in the browser's storage. The Content Security Policy makes stealing it hard; an httpOnly cookie would be stronger.
- The per-network limits rely on Render's traffic passing through Cloudflare. The limit per email address does not depend on it.
- The free plans have monthly limits of their own. Someone who keeps the site busy all month, or a large attack from many networks, can still use them up and slow or stop the site. No data is lost or shown by that.
