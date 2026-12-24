# Putting Jarlume online with Render (free)

`render.yaml` describes everything: a free PostgreSQL database (`jarlume-db`) and one free web
service (`jarlume`) that serves the website and the API from the same address.

## Steps

1. Make an email key at brevo.com (free, 300 emails a day). If you made one for another project you can use it again.
   Under **Senders**, verify the address emails come from. Under **SMTP & API**, create an API key.
2. In Render, choose **New**, then **Blueprint**, and pick this repo (branch `main`).
3. Render asks for `BREVO_API_KEY` and `MAIL_FROM` (the verified address). Type them there; they never go into Git.
4. Click **Apply**. The first build takes about 5 to 10 minutes. When `jarlume` shows **Live**, open its address.
5. In GitHub, under **Settings > Secrets and variables > Actions > Variables**, add `SITE_URL` with that address.
   `keep-awake.yml` then wakes the free server at 9 am and 9 pm India time, so that summaries and reminders are sent.

Every push to `main` puts the new version online.

## Good to know about the free plan

- **The free database expires 30 days after it is created.** Before then, upgrade it, or make a free Neon
  database and set `DB_URL` (`jdbc:postgresql://<host>/<db>?sslmode=require`), `DB_USERNAME` and `DB_PASSWORD`.
- The server sleeps after 15 minutes without visits. The next visit takes about a minute to wake it.

## Month-end summary

Sent on the last day of the month from 8 pm in each person's own time zone, or in the two days after if the
server was asleep. Each person gets each month once (`summary_log`), and can switch it off on the account page.

## Daily database backups

`.github/workflows/db-backup.yml` runs every night at 03:00 India time, encrypts the copy and keeps it for 30 days.
Add two repository secrets once: `DATABASE_URL` (Render > jarlume-db > Connect > External Database URL) and
`BACKUP_PASSPHRASE` (a long password you make up; without it the backups can't be opened).

To restore:

```bash
gpg --decrypt --output jarlume.dump jarlume-db-2027-01-10.dump.gpg
pg_restore --clean --if-exists --no-owner --dbname "<External Database URL>" jarlume.dump
```

## Settings

| Variable | Required | Notes |
|----------|----------|-------|
| `SPRING_PROFILES_ACTIVE` | yes | `prod` |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` | yes | filled in by the Blueprint |
| `DB_URL` | no | a full JDBC address, instead of host, port and name |
| `JWT_SECRET` | yes | made by Render; changing it signs everyone out |
| `BREVO_API_KEY`, `MAIL_FROM` | for emails | without them, emails only go to the log |
| `APP_BASE_URL` | no | the address used in emails and links; Render's own by default, set it for your own domain |
| `SUMMARY_EMAILS_ENABLED`, `REMINDER_EMAILS_ENABLED`, `RATES_ENABLED` | no | `false` switches one off |
| `JWT_EXPIRATION_MINUTES`, `JWT_REMEMBER_MINUTES` | no | 1 day, and 30 days with "Keep me signed in" |
