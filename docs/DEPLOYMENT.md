# Putting Jarlume online with Render (free)

`render.yaml` describes one free web service (`jarlume`) that serves the website and the API from the
same address. The data lives in a free PostgreSQL database at Neon, which does not expire. (Render's own
free database stops after 30 days, and each workspace can have only one.)

## Steps

1. Make a free project at neon.com, in the region **Singapore**. Choose **Connect** and copy the
   connection string. It starts with `postgresql://` and holds the password, so keep it private.
2. Make an email key at brevo.com (free, 300 emails a day). If you made one for another project you can use it again.
   Under **Senders**, verify the address emails come from. Under **SMTP & API**, create an API key.
3. In Render, choose **New**, then **Blueprint**, and pick this repo (branch `main`).
4. Render asks for `DB_URL` (the string from step 1), `BREVO_API_KEY` and `MAIL_FROM` (the verified address).
   Type them there; they never go into Git.
5. Click **Apply**. The first build takes about 5 to 10 minutes. When `jarlume` shows **Live**, open its address.
6. In GitHub, under **Settings > Secrets and variables > Actions > Variables**, add `SITE_URL` with that address.
   `keep-awake.yml` then wakes the free server at 9 am and 9 pm India time, so that summaries and reminders are sent.

Every push to `main` puts the new version online.

The free server sleeps after 15 minutes without visits. The next visit takes about a minute to wake it.

To keep it awake, let a free uptime service open `https://<your address>/actuator/health` every 10 minutes.
That path does not touch the database, which has to sleep in between: the free one runs for about 400 hours a month.
Render's free 750 hours a month are shared by all the free services in the workspace, and one that is always
awake uses up to 744 of them.

## Continue with Google (free, optional)

The button appears on the account page once the server has a key from Google.

1. Open console.cloud.google.com/auth and make a project called Jarlume. Fill in the app name and your email,
   and choose **External**.
2. Under **Clients**, choose **Create client**, then **Web application**. Under **Authorized redirect URIs** add
   `https://<your address>/google`, exactly like that.
3. Copy the client ID and the client secret into Render, under **Environment**, as `GOOGLE_CLIENT_ID` and
   `GOOGLE_CLIENT_SECRET`. Never put the secret into Git.

**Publish app** is not needed: Jarlume asks only for the name, email and profile, and such apps work for everyone while in testing.

## Month-end summary

Sent on the last day of the month from 8 pm in each person's own time zone, or in the two days after if the
server was asleep. Each person gets each month once (`summary_log`), and can switch it off on the account page.

## Daily database backups

`.github/workflows/db-backup.yml` runs every night at 03:00 India time, encrypts the copy and keeps it for 30 days.
It runs only while this repo is private, because anyone could download the files from a public one.
Add two repository secrets once: `DATABASE_URL` (the connection string from Neon) and
`BACKUP_PASSPHRASE` (a long password you make up; without it the backups can't be opened).

To restore:

```bash
gpg --decrypt --output jarlume.dump jarlume-db-2027-01-10.dump.gpg
pg_restore --clean --if-exists --no-owner --dbname "<connection string>" jarlume.dump
```

## Settings

| Variable | Required | Notes |
|----------|----------|-------|
| `SPRING_PROFILES_ACTIVE` | yes | `prod` |
| `DB_URL` | yes | the connection string from Neon, or a JDBC address together with `DB_USERNAME` and `DB_PASSWORD` |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | no | instead of `DB_URL`, with `DB_USERNAME` and `DB_PASSWORD` |
| `JWT_SECRET` | yes | made by Render; changing it signs everyone out |
| `BREVO_API_KEY`, `MAIL_FROM` | for emails | without them, emails only go to the log |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | "Continue with Google"; without them the button is hidden |
| `APP_BASE_URL` | no | the address used in emails and links; Render's own by default, set it for your own domain |
| `SUMMARY_EMAILS_ENABLED`, `REMINDER_EMAILS_ENABLED`, `RATES_ENABLED` | no | `false` switches one off |
| `JWT_EXPIRATION_MINUTES`, `JWT_REMEMBER_MINUTES` | no | 1 day, and 30 days with "Keep me signed in" |
