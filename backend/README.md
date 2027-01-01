# Slotwise backend

The API that replaces the WhatsApp group and the Google Form for booking courts, lab equipment
and seminar rooms. It follows the contract in [API.md](../API.md). How it works and why is in
[ARCHITECTURE.md](../docs/ARCHITECTURE.md).

## Run it locally

You need Node 22 or newer and a MongoDB **replica set**, because bookings use transactions. A free
MongoDB Atlas cluster is one. So is a local `mongod --replSet rs0` after `rs.initiate()` in mongosh.

```bash
cd backend
npm ci
cp .env.example .env      # fill in MONGODB_URI, JWT_SECRET and CRON_SECRET
npm run seed              # sample data, prints the check-in codes
npm run dev               # http://localhost:4000/api/v1/health
```

## Environment variables

| Name                    | Needed          | Meaning                                                                                                                                             |
| ----------------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`           | yes             | Connection string, with the database name in it                                                                                                     |
| `JWT_SECRET`            | yes             | At least 32 random characters                                                                                                                       |
| `CRON_SECRET`           | yes             | At least 16 random characters, for `POST /internal/sweep`                                                                                           |
| `FRONTEND_ORIGINS`      | for the website | Allowed origins, comma separated. `http://localhost:5173` is always allowed                                                                         |
| `ALLOWED_EMAIL_DOMAINS` | no              | Who may register, comma separated. Default `campus.test`                                                                                            |
| `BREVO_API_KEY`         | no              | Turns on email for codes, reminders, waitlist offers and admin cancellations                                                                        |
| `SMTP_URL`              | no              | The same over SMTP, for hosts that allow it. Render's free plan does not                                                                            |
| `EMAIL_FROM`            | with email      | `Slotwise <bookings@your-domain>`, a sender the mail service has verified                                                                           |
| `VERIFY_EMAIL`          | no              | `true`: a new account must enter a code from its mailbox before it books. Needs email and a real domain in `ALLOWED_EMAIL_DOMAINS`, or it stays off |
| `PORT`                  | no              | Default 4000. Render sets it                                                                                                                        |
| `TRUST_PROXY_HOPS`      | no              | Proxies in front of the app, for rate limits per IP. Default 1                                                                                      |
| `LOG_LEVEL`             | no              | Default `info`                                                                                                                                      |

## Scripts

| Command                             | What it does                                                                  |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| `npm run dev`                       | Runs with reload                                                              |
| `npm run build`, `npm start`        | Compiles to `dist/` and runs that                                             |
| `npm test`                          | All tests, against a real in-memory MongoDB replica set                       |
| `npm run lint`, `npm run typecheck` | ESLint with Prettier, and TypeScript                                          |
| `npm run seed`                      | Fills an empty database. `npm run seed -- --reset` wipes the database first   |
| `npm run race -- <url>`             | 50 parallel bookings for one slot. Prints the counts, then cancels the winner |

The first `npm test` downloads a MongoDB binary. To use one you have, set
`MONGOMS_SYSTEM_BINARY=/path/to/mongod`.

## Deploy: MongoDB Atlas and Render, both free

1. **Atlas.** Create a free M0 cluster. Under Database Access add a user with a generated password.
   Under Network Access allow `0.0.0.0/0`, because Render's free plan has no fixed address. Under
   Connect > Drivers choose Node.js "2.2.12 or later", which gives the long string that starts with
   `mongodb://` and lists three hosts. Put the database name in it: `...:27017/slotwise?ssl=true&...`.
   The short `mongodb+srv://` string also works, but the driver under Mongoose 8 has an open security
   advisory about the lookup it does ([GHSA-qmhq-mh7j-xr7c](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c)).
2. **Render.** Choose New > Blueprint and pick this repository; it reads
   `render.yaml`. Enter `MONGODB_URI`, and `FRONTEND_ORIGINS` as the exact address of the website,
   without a path. Render makes `JWT_SECRET` and `CRON_SECRET` itself.
   By hand instead: New > Web Service, root directory `backend`, build `npm ci && npm run build`,
   start `npm start`, health check `/api/v1/health`, and the variables from the table above.
3. **Check.** `https://YOUR-API.onrender.com/api/v1/health` must answer `{"ok":true,"db":"up"}`.
4. **Seed**, from your own computer: put the Atlas string in `backend/.env` as `MONGODB_URI`, then
   `npm run seed`. Write down the check-in codes it prints.
5. **Cron.** At a free service such as cron-job.org, call
   `POST https://YOUR-API.onrender.com/api/v1/internal/sweep` every 5 minutes with the header
   `X-Cron-Secret`. The value is in Render under Environment. This also keeps the server awake.
6. **Race demo.** `npm run race -- https://YOUR-API.onrender.com` must show one `201 CREATED` and 49
   `409 SLOT_TAKEN`. It uses 5 seeded accounts, ten requests each.

## Demo logins

Sample data only. The password is `Demo@1234` for all of them, and it is public, so never keep real
data in a database that has these accounts.

| Email                  | Role    | What to see                                                |
| ---------------------- | ------- | ---------------------------------------------------------- |
| `student1@campus.test` | student | An upcoming booking and an open waitlist offer             |
| `student2@campus.test` | student | 2 strikes and a past no-show                               |
| `staff@campus.test`    | staff   | Walk-ins, check-in by hand, cancelling, new check-in codes |
| `admin@campus.test`    | admin   | Blocks, strikes, rules, audit log, statistics              |

A staff member can get a new check-in code with `POST /admin/resources/:id/rotate-code`.

## AI tools used

- Claude Code: backend build
- Google Antigravity: testing
- OpenCode: review

## Open-source libraries

Express, Mongoose, Zod, jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit, pino, pino-http and
Nodemailer. For development: TypeScript, tsx, Vitest, supertest, mongodb-memory-server, ESLint,
typescript-eslint and Prettier. Thank you to their maintainers.
