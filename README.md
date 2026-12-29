# Jarlume

A colourful expense tracker: a monthly amount, every expense, bills, subscriptions, loans and
savings, in 152 currencies and 6 languages.

- **Accounts**: create account (a 6-digit code checks the email first), sign in, "keep me signed in" (30 days), sign out, forgotten password, change password, delete account.
- **Saved on the server**: the same figures on every device. Changes made offline, or on two devices at once, are put together.
- **Month-end summary**: on the last evening of each month, from the 1st to the last day, by email with a PDF. Any month can also be downloaded, or shared as a link with a picture.
- **Shared budgets**: family or flatmates use one monthly amount, each from their own account, and join with an invitation link.
- **Reminders by email** before a bill, subscription or card bill is due, only for people who switch them on.
- **Try before signing up**: visitors get the whole website with sample data; what they typed comes along when they create an account.

**API docs:** https://jarlume.onrender.com/docs lists everything the backend can do, and lets you try it.

## Run it on your computer

You need Java 21 and Docker (for the database).

```bash
docker compose up -d          # the database
cd backend
./mvnw spring-boot:run        # the website and the API
```

Open http://localhost:8080. Without an email key, emails (with their links) are written to the
console, so signing up and "Forgot your password?" can be tried too.

Tests: `./mvnw test` (needs the database running).

## How it is built

| Part | Where | What |
|------|-------|------|
| Website | `backend/src/main/resources/static` | HTML, CSS and JavaScript, no build step. 3D with three.js. |
| `auth` | `backend/src/main/java/com/jarlume` | sign-up, sign-in, password reset; JWT, BCrypt |
| `data` | | everything a person saves, one version number per person |
| `summary` | | the month's figures, the PDF, the picture and the month-end email |
| `budget` | `/api/budgets` | budgets several people use together |
| `share` | | public links to a month |
| `remind` | | emails before bills, renewals and card bills |
| `rates` | | exchange rates, once a day |
| `common/alert` | | an email to the owner when something breaks |
| `common/docs` | | the API docs page, made from the controllers and their Javadoc |
| Tables | `backend/src/main/resources/db/migration` | PostgreSQL, created by Flyway |

Java 21, Spring Boot 4, PostgreSQL 16.

Putting it online: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). What protects people's data: [docs/SECURITY.md](docs/SECURITY.md).
