# Security notes

What protects people's data in Jarlume, and what is still left to do.

## In place

- **Passwords** are hashed with BCrypt, never stored or logged. 8 to 72 characters, with a letter and a number.
- **Sign-in tokens (JWT)** last a day, or 30 days with "Keep me signed in". Changing or resetting the password signs out every other device.
- **Everyone sees only their own data**: every query uses the account from the token, never a number sent by the browser.
- **On a shared computer**: without "Keep me signed in" everything goes when the browser closes, and signing out removes that person's copy from the browser.
- **Signing in with Google** uses a code that works once, tied to the browser that asked for it (state and PKCE), and no script of Google's runs on the site. If a Gmail or Google Workspace email already has an account, Google opens it and the old password and sign-ins stop working, in case somebody else had made that account. For any other address, the password is asked for once before the two are joined.
- **The offline copy** (`sw.js`) holds only the website's own files and fonts. Requests under `/api` never go through it.
- **Password reset**: a random one-time link, 30 minutes long, of which only a hash is stored. The reply is the same whether the email has an account or not.
- **Rate limits** on wrong passwords, sign-ups, sign-ins, reset requests and share pictures. Kept in memory, so a restart resets them.
- **Shared links** hold only a month's totals, behind a random 20-character address, and stop working when removed. Search engines are asked to stay away.
- **Unsubscribe links** are signed, so nobody can switch off someone else's emails.
- **Input checks** on everything sent to the server; unknown fields and very large requests are refused.
- **Headers**: a Content Security Policy (scripts only from this site, no framing), HSTS, no sniffing, no referrer to other sites.
- **Errors** never show stack traces. Only `/actuator/health` is public.
- **Secrets** come from environment variables only. The Docker image does not run as root.

## Known limits

- Email addresses are not verified, so someone can sign up with an address that isn't theirs. Its owner can unsubscribe from the emails or take the account over with "Forgot your password?".
- Sign-up says when an address already has an account.
- Someone can lock an address out for 15 minutes by typing wrong passwords on purpose.
- The sign-in token is in the browser's storage. The Content Security Policy makes stealing it hard; an httpOnly cookie would be stronger.
- The per-network limits trust the address the host passes on (`X-Forwarded-For`), which a determined attacker may be able to fake. The limit per email address does not depend on it.
