<p align="center">
  <a href="https://slotwise.perfectionists.me">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
      <img src="docs/assets/logo.svg" alt="Slotwise" width="420">
    </picture>
  </a>
</p>

<h3 align="center">Campus booking for courts, lab gear and rooms.<br>Book the court, not the argument.</h3>

<p align="center">
  <a href="https://slotwise.perfectionists.me"><img alt="Open the live app" src="https://img.shields.io/badge/Open_the_live_app-7C3AED?style=for-the-badge" height="40"></a>
</p>

<p align="center">
  <a href="https://github.com/AdhityaSreenivas/slotwise/actions/workflows/ci.yml"><img alt="CI status" src="https://github.com/AdhityaSreenivas/slotwise/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="#proof"><img alt="Backend tests: 90 passed" src="https://img.shields.io/badge/backend_tests-90_passed-00D9C0?labelColor=0D0618"></a>
  <a href="#proof"><img alt="Lighthouse accessibility: 100" src="https://img.shields.io/badge/lighthouse_a11y-100-FFC83D?labelColor=0D0618"></a>
  <a href="#tech-stack"><img alt="Stack: React, Express, MongoDB" src="https://img.shields.io/badge/stack-React_%2B_Express_%2B_MongoDB-6C2BFF?labelColor=0D0618"></a>
</p>

<p align="center">
  <a href="https://github.com/alshadnjr/slotwise/releases/download/demo-video/slotwise_devduel_r1_v3.mp4">Demo video</a> ·
  <a href="#try-it-in-60-seconds">Try it</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#proof">Proof</a> ·
  <a href="#local-setup">Setup</a> ·
  <a href="https://slotwise-acma.onrender.com/api/v1/health">API health</a> ·
  <a href="#team">Team</a>
</p>

<p align="center">
  <a href="https://github.com/alshadnjr/slotwise/releases/download/demo-video/slotwise_devduel_r1_v3.mp4"><img src="docs/assets/thumbnail.png" alt="Watch the Slotwise demo video" width="720"></a>
</p>

Slotwise replaces a WhatsApp group and a Google Form with one live timetable. Anyone can see what is free,
students book in two taps, and staff keep control. Backup address:
[slotwise-chi-coral.vercel.app](https://slotwise-chi-coral.vercel.app).

## Try it in 60 seconds

On the [sign-in page](https://slotwise.perfectionists.me/login), tap a demo account to fill the form.
The password for all three is `Demo@1234`.

| Button | Account | Role |
| --- | --- | --- |
| Student | `student1@campus.test` | Books, joins waitlists, checks in |
| Staff | `staff@campus.test` | Caretaker or lab assistant |
| Admin | `admin@campus.test` | Sports or lab office |

1. **Browse without signing in.** [Open the app](https://slotwise.perfectionists.me/app) and pick a court.
2. **Book.** Sign in as Student, tap a free slot, then tap Book.
3. **See a conflict.** Tap a slot marked Booked and join its waitlist.
4. **Check in.** Check-in opens 10 minutes before a booking starts. As Staff, make a new check-in code for the
   venue, then enter it as Student under My bookings.
5. **Block a court.** As Admin, choose a time and a reason. You see who is affected before you confirm.

> The API runs on a free server. If it has gone to sleep, the first load can take up to 60 seconds.
> A student can hold two bookings at a time, so cancel one if the app says you are at the limit.

## The problem

Our campus books shared places in a WhatsApp group and a Google Form. Both collect messages. Neither knows the
truth.

- **Double claims.** Two people claim 6 PM and find out at the court.
- **No-shows.** Someone books and never comes, and the court stays empty.
- **No visibility.** Nobody knows what is free without scrolling and asking.
- **No control.** The caretaker has a paper register and cannot override the chat.

| Who | What they need |
| --- | --- |
| Students | See what is free, book quickly, trust the result |
| Caretakers | Add people from the paper register, check people in |
| Lab staff | Protect equipment time and close a bench for repairs |

The full workflow and the limits of our solution are in [docs/PROJECT.md](docs/PROJECT.md).
**Every judging question is answered** in [section 7](docs/PROJECT.md#7-answers-to-the-judging-questions).

## What people at other colleges say

These are reactions to Slotwise from people at other colleges, in their own words. They have not used it on their
own campus yet.

> "This is a really useful solution, i have always wanted to do this myself but just wasn't able to. I would definitely use this over calls and whatsapp anyday. Great idea and well executed. Waiting for this to be in my campus"
>
> **Krishna, MSAP**

<!-- -->

> "Wow, if only our college had something like this."
>
> **Dhanya, SKCET**

<!-- -->

> "This would be very useful not only in my college, but in the whole town. I would much rather book through such a service than have to deal with so many calls and messages"
>
> **Shivashylee, Krishna University**

<!-- -->

> "I love the idea of such a booking service, would have prevented so many petty fights from taking place."
>
> **Roger Prakas, KPR**

<!-- -->

> "We have the hall booking system in our portal. but we seriously need the sports arena booking system in our college, it is getting too crowded and out of control nowadays. Especially with the freshers."
>
> **SRM**

## How it works

```mermaid
flowchart LR
    A[Browse<br/>no sign-in] --> B{Slot free?}
    B -- Yes --> C[Book]
    B -- No --> W[Join waitlist]
    C --> D{Checked in within<br/>15 min of the start?}
    D -- Yes --> E[Play]
    D -- No --> F[Slot released<br/>strike added]
    F --> O[Offer to next<br/>in line, 10 min]
    W --> O
    O -- Accepted --> C
    O -- Ignored --> N[Next person]
```

## Handling the messy parts

Source paths are under `backend/src/`, tests under `backend/test/`.

| Case | What happens | Code | Test |
| --- | --- | --- | --- |
| Double booking | A unique index on place and start time lets one booking in. The rest roll back with `409 SLOT_TAKEN`. | [claims.ts](backend/src/modules/bookings/claims.ts), [create.ts](backend/src/modules/bookings/create.ts) | [bookings](backend/test/bookings.test.ts) |
| Double tap | The same `Idempotency-Key` returns the first booking again, never a second one. | [idempotency.ts](backend/src/lib/idempotency.ts) | [bookings](backend/test/bookings.test.ts) |
| No-show | Check-in closes 15 minutes after the start. The slot is released and a strike is added. | [no-shows.ts](backend/src/modules/bookings/no-shows.ts), [sweep.ts](backend/src/lib/sweep.ts) | [sweep](backend/test/sweep.test.ts) |
| Waitlist offer | The freed slot is held for the first in line for 10 minutes, then goes to the next person. | [offers.ts](backend/src/modules/waitlist/offers.ts) | [waitlist](backend/test/waitlist.test.ts) |
| Late cancel | Less than 60 minutes before the start adds a strike. A mistaken booking can be undone for 5 minutes. | [service.ts](backend/src/modules/bookings/service.ts) | [bookings](backend/test/bookings.test.ts) |
| Repeat offenders | Three strikes in 30 days pause booking for 7 days. | [strikes.ts](backend/src/modules/auth/strikes.ts) | [bookings](backend/test/bookings.test.ts) |
| Spam and hoarding | Failed logins, sign-ups and writes are rate limited. Bookings and minutes per day are capped. | [rate-limit.ts](backend/src/lib/rate-limit.ts), [rules.ts](backend/src/modules/bookings/rules.ts) | [auth](backend/test/auth.test.ts), [bookings](backend/test/bookings.test.ts) |
| Walk-ins | Staff add people from the paper register, under the same clash rules as the app. | [admin/bookings.ts](backend/src/modules/admin/bookings.ts) | [admin](backend/test/admin.test.ts) |
| Admin block | Clashing bookings are cancelled without a strike, and the people are notified. | [blocks.ts](backend/src/modules/admin/blocks.ts) | [admin](backend/test/admin.test.ts) |
| Accountability | Staff actions write an audit entry in the same transaction. | [audit.ts](backend/src/lib/audit.ts) | [admin](backend/test/admin.test.ts) |
| Partial adoption | Anyone can open a court's link without an account, and paper users still count as walk-ins. | [resources/routes.ts](backend/src/modules/resources/routes.ts) | [resources](backend/test/resources.test.ts) |

## Proof

| Claim | Result | Where it comes from |
| --- | --- | --- |
| No double bookings | 50 parallel requests, **1 booked, 49 refused** | [race.ts](backend/scripts/race.ts) against the live server, 1 January 2027 |
| Backend tests | **90 passed**, 0 failed | `npm test` in `backend/`, commit `630c8ce` |
| Accessibility | Lighthouse **100** | Live `/app` page, mobile emulation |
| Performance | Lighthouse **95** | Same single run. Scores vary between runs |

Repeat the race yourself with the command under [Tests](#tests). It cancels the winning booking afterwards.

## Architecture

```mermaid
flowchart LR
    U[React app<br/>Vercel] -- HTTPS, JSON --> API[Express API<br/>Render]
    API -- transactions --> DB[(MongoDB Atlas<br/>unique indexes)]
    CRON[Cron, every 5 min] --> S[Background sweep]
    API --- S
    S -- no-shows, offers, reminders --> DB
```

**Frontend.** A React single-page app. It checks every API response against a schema, refreshes availability
every 20 seconds, and explains errors in plain words.

**API.** Routes only validate input. Services hold the rules, and each change is one transaction.

**Database.** Every occupied slot is one document with a unique index. The database decides who wins, so the
guarantee also holds with several servers.

**Sweep.** It runs on a timer, on a cron call and before relevant requests, so the state is right even after
the free server has slept.

The data model, security and what breaks first at 10 times the users are in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Tech stack

| Area | Tools |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS 4, TanStack Query, Zod, Motion, GSAP, three.js |
| Backend | Node 22, TypeScript, Express 5, Zod, JWT, bcrypt |
| Database | MongoDB Atlas with Mongoose 8 |
| Testing | Vitest, Supertest, mongodb-memory-server, Playwright, axe, GitHub Actions |
| Hosting | Vercel, Render, MongoDB Atlas, cron-job.org |
| Design | Bricolage Grotesque, IBM Plex Sans, IBM Plex Mono, Phosphor icons |

## Local setup

You need Node 22 or newer. The full setup also needs a MongoDB **replica set**, because bookings use
transactions. A free Atlas cluster is one.

```bash
git clone https://github.com/AdhityaSreenivas/slotwise.git
cd slotwise
```

**Only the website, with a mock API**

```bash
cd frontend
npm ci
npm run dev:mock          # http://localhost:5173
```

**Everything**

```bash
cd backend
npm ci
cp .env.example .env      # fill in the variables below
npm run seed              # sample data, prints the check-in codes
npm run dev               # http://localhost:4000/api/v1/health
```

```bash
# in a second terminal
cd frontend
npm ci
npm run dev               # http://localhost:5173
```

| Where | Variables |
| --- | --- |
| Backend, required | `MONGODB_URI`, `JWT_SECRET`, `CRON_SECRET` |
| Backend, optional | `FRONTEND_ORIGINS`, `ALLOWED_EMAIL_DOMAINS`, `VERIFY_EMAIL`, `SMTP_URL`, `EMAIL_FROM`, `PORT`, `TRUST_PROXY_HOPS`, `LOG_LEVEL` |
| Frontend | `VITE_API_URL`, `VITE_USE_MOCKS` |

Details and deployment steps: [backend/README.md](backend/README.md) and
[frontend/README.md](frontend/README.md).

### Tests

```bash
# in backend/
npm test
npm run race -- https://slotwise-acma.onrender.com

# in frontend/
npm test
npx playwright install chromium   # once
npm run e2e
```

## API overview

Paths start with `/api/v1`. The full contract is in [API.md](API.md).

| Endpoint | Access | Purpose |
| --- | --- | --- |
| `GET /resources/:id/availability` | Public | Slots of one day |
| `POST /auth/login` | Public | Sign in |
| `POST /bookings` | Student | Book, safe to retry |
| `POST /bookings/:id/cancel` | Owner | Cancel, and say if it cost a strike |
| `POST /bookings/:id/check-in` | Owner | Check in with the venue code |
| `POST /waitlist` | Student | Join the line for a slot |
| `POST /waitlist/:id/accept` | Owner | Take an offered slot |
| `POST /admin/walk-ins` | Staff | Add someone from the paper register |
| `POST /admin/blocks` | Admin | Close a time and notify people |
| `GET /admin/audit` | Admin | Who changed what, and why |

## AI tools used

Disclosed as the rules require. We set the requirements and the design direction, and reviewed the result.

- **Claude Code:** wrote much of the backend, frontend, tests and documentation, and the video's motion graphics.
- **Google Antigravity:** testing, and capturing and editing the demo video.
- **OpenCode:** code review.

## Team

**Perfectionists**, Jain University

- **Adhitya Sreenivas S**, Team Leader, backend: [@AdhityaSreenivas](https://github.com/AdhityaSreenivas)
- **Alshadh S**, frontend, backend structure: [@alshadnjr](https://github.com/alshadnjr)

Built for Dev Duel, Elan & nVision 2027, IIT Hyderabad.

Photos are from Unsplash and do not show the real venues. All people and bookings are sample data. Library
credits: [backend](backend/README.md#open-source-libraries), [frontend](frontend/README.md#credits).

## License

No open-source license has been chosen yet. All rights reserved by the authors.
