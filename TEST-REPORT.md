# Slotwise Backend Test Report

> **This report covers an earlier version**, commit `90210ec`, tested on the morning of 1 January 2027. Bug 1
> (login limit) and Bug 2 (`npm ci`) were fixed afterwards, see [REPORT.md](REPORT.md). The newest automated
> results are under [Actions](https://github.com/AdhityaSreenivas/slotwise/actions).

- **Date & Time:** 2027-01-01 12:22:13 IST (`2027-01-01T06:52:13Z`)
- **Branch:** `backend-tests` (branched from `backend`)
- **Commit Tested:** `90210eccb634da4384f5f26e8b5c0d5273e59f65` (`90210ec`)
- **Local Environment:** macOS (darwin-arm64), Node `v26.8.1`, npm `11.19.0` (fallback `npx npm@10`), MongoDB `8.0.40` (Vitest) / `8.3.16` (local race harness via `mongodb-memory-server`)
- **Deployed Backend:** `https://slotwise-acma.onrender.com`
- **Deployed Frontend Origin:** `https://slotwise-chi-coral.vercel.app`
- **Contract Read:** `API.md` (at repo root — note: `docs/API.md` does not exist on branch `backend`) and `docs/ARCHITECTURE.md`

---

## Summary Table

### Part A: Local (`backend/`)

| ID | Case | Result | Evidence |
| --- | --- | --- | --- |
| A1a | `npm ci` (npm `11.19.0`) | **FAIL** | Exit 1 (`EUSAGE`): `package-lock.json` missing optional platform bindings (`@esbuild/*@0.28.2`, `lightningcss-*@1.33.0`, `@rolldown/binding-*@1.6.0`, `fsevents@2.3.3`, `napi-windows-process-start-time@0.1.0`). |
| A1b | `npx --yes npm@10 ci` | **PASS** | Exit 0: added 325 packages, 2 critical audit vulnerabilities (`mongodb` via `mongoose@8.24.15`, see Observations). Note: did not install `@rolldown/binding-darwin-arm64@1.6.0`. |
| A1c | `npm run lint` | **PASS** | Exit 0: `eslint . && prettier --check .` clean. |
| A1d | `npm run typecheck` | **PASS** | Exit 0: `tsc --noEmit` clean. |
| A1e | `npm test` (Vitest) | **FAIL → PASS (with workaround)** | First run failed at startup (`Error: Cannot find native binding` for `@rolldown/binding-darwin-arm64@1.6.0`). After `npx --yes npm@10 install --no-save --no-package-lock @rolldown/binding-darwin-arm64@1.6.0 @esbuild/darwin-arm64@0.28.2 lightningcss-darwin-arm64@1.33.0`: **10/10 test files, 80/80 tests passed** in `18.97s`. |
| A2 | Local replica set + `seed` + `scripts/race.ts` (50 parallel) | **PASS** | Seeded 15 users, 7 resources on `mongodb-memory-server` replica set (`8.3.16`). `race.ts` on Badminton Court 1 (`2027-01-03T00:30:00.000Z`): `201 CREATED: 1`, `409 SLOT_TAKEN: 49`, `197 ms`. |

### Part B: Deployed Server (`https://slotwise-acma.onrender.com`)

| ID | Case | Request(s) | Status Code(s) | Result | Evidence |
| --- | --- | --- | --- | --- | --- |
| B1 | Health check | `GET /api/v1/health` | `200` | **PASS** | `{"ok":true,"db":"up"}` in `0.281s` (DNS `4ms`, TLS `129ms`, TTFB `281ms`). Helmet headers present. |
| B2 | Demo logins, wrong password, 11 fast wrong logins | `POST /api/v1/auth/login` (4 demo, 1 unknown email, 11 fast wrong, 8 follow-up, `curl -4`/`-6`) | `200` (4 demo), `401` (unknown + all 11 wrong), `429` (only after 10 in one bucket) | **FAIL** | All 4 demo logins returned `200` (`student1`, `student2`, `staff`, `admin`). Wrong password returned `401 INVALID_CREDENTIALS`, identical to unknown email. **However, 12 fast sequential wrong logins (1 unknown + 11 wrong) all returned `401` with zero `429`** because `ratelimit` alternated across two separate buckets (`A: remaining 9→6`, `B: remaining 9→2`). A follow-up burst of 8 drained Bucket B (`1→0→429×6`, `Retry-After: 879`). ~30s later, `curl -4` and `curl -6` both hit a **third** fresh bucket (`C: remaining 9→8`). See **Bug 1**. |
| B3 | Register with non-allowed domain | `POST /api/v1/auth/register` (`outsider@gmail.com`) | `403` | **PASS** | `{"error":{"code":"EMAIL_DOMAIN_NOT_ALLOWED","message":"Use your campus email address.","details":{"allowedDomains":["campus.test"]}}}` |
| B4 | Public availability (today & tomorrow IST, all 7 resources, no token) | `GET /api/v1/resources` + 14× `GET /api/v1/resources/:id/availability?date=2027-01-01\|02` | `200` (×15); invalid date `400`; unknown ID `404` | **PASS** | All 7 resources returned (`Badminton Court 1/2`, `Tennis Court`, `Squash Court`, `3D Printer`, `Oscilloscope Bench`, `Seminar Room 101`). No `mine` status without token; no `checkInCode` key. With `student1` token, tomorrow's Badminton Court 1 shows `status: "mine"` on owned slots. Squash Court `2027-01-03` shows `6 blocked, 10 free`. |
| B5 | Book free slot as `student1` + `Idempotency-Key` replay | `POST /api/v1/bookings` (same UUID key twice) + invalid UUID + concurrent 5× same key (`racer1`) | `201`, then `200`; invalid key `400`; 5× parallel `1×201, 4×200` | **PASS** | Both calls returned booking `6b3749898f206beba498862c` (no duplicate). Concurrent 5× race with one key returned `1×201, 4×200`, all with booking ID `6b3749b48f206beba4988a49`. Note: `student1` initially held 2/2 active bookings (pre-existing accepted waitlist offer), so we tested B8 first, released tomorrow 20:00 (0 waiters, >60m, no strike), then tested B5 on that slot. See **Observation A** for different-body replay behavior. |
| B6 | Live 50-request race | `npx tsx scripts/race.ts https://slotwise-acma.onrender.com` | `1×201`, `49×409` | **PASS** | `50 parallel bookings for Badminton Court 1, 2027-01-03T00:30:00.000Z` → `201 CREATED: 1`, `409 SLOT_TAKEN: 49`, `15509 ms`. Winner cancelled automatically by `race.ts`. |
| B7 | Overlapping, out-of-hours, and rule violations | `POST /api/v1/bookings` (9 cases, `racer1`) | `422` / `409` / `400` | **PASS** | `outsideHours` (05:00–06:00 and 22:00–23:00 → `422`), `notOnSlotBoundary` (10:30–11:30 on 60m court → `422`), `inPast` (`422`), `maxAdvanceDays` (+10d → `422`), `maxMinutesPerDay` (3h court → `422`, `limit: 120, used: 0`), exact overlap (`409 SLOT_TAKEN`), partial 2-slot overlap (`409 SLOT_TAKEN`), `end <= start` (`400 VALIDATION`). |
| B8 | Third active booking refused (`maxActivePerUser`) | `POST /api/v1/bookings` (`student1`, already holding 2/2) + concurrent 5-slot burst (`racer1`) | `422`; burst `2×201, 3×422` | **PASS** | `student1` received `422 RULE_VIOLATION` (`details: {"rule":"maxActivePerUser","limit":2}`). Concurrent 5 different slots for `racer1` returned `2×201 CREATED, 3×422 maxActivePerUser` (`bookingSeq` lock held on Atlas M0). |
| B9 | Check-in: before window, wrong code, right code | `POST /api/v1/bookings/:id/check-in` (`racer4`, Seminar Room 101 `12:30–13:00 IST`) + `POST /api/v1/admin/resources/:id/rotate-code` (`staff`) | `409`, `400`, `200` (2nd tap `200`, cancel after `409`) | **PASS** | Pre-window (`06:37Z`, opens `06:50Z`): `409 CHECKIN_NOT_OPEN`. Inside window (`06:51Z`), wrong code: `400 CHECKIN_CODE_INVALID`. After rotating code via `staff` (`200`), right code: `200 status=checked_in`. Repeat tap: `200 checked_in`. Owner cancel after check-in: `409 NOT_CANCELLABLE`. *(Note: Seminar Room 101's code was rotated on live DB; code value is not printed here.)* |
| B10 | Waitlist: join, cancel, offer notif, accept, accept after expiry | `POST /waitlist`, `POST /bookings/:id/cancel`, `GET /notifications`, `GET /waitlist/me`, `POST /waitlist/:id/accept`, `DELETE /waitlist/:id` | `201`, `200`, `200`, `201`, `410` | **PASS** | `student2` joined `student1`'s slot (`201`, `position: 1`); `student1` cancelled (`200`, `strikeAdded: false`); `student2` received `waitlist_offer` notification & status `offered`; `student2` accepted (`201`). Separate expiring offer (`racer2`, Oscilloscope Bench, `offerExpiresAt: 2027-01-01T06:47:03.639Z`) accepted at `06:51:14Z` → `410 OFFER_EXPIRED`, status flipped to `expired`, slot freed back to `free`. Also verified `409 SLOT_FREE`, `409 ALREADY_WAITING` (duplicate & own-slot), `409 NOT_OFFERED`, and cross-user accept `403 FORBIDDEN`. |
| B11 | Late cancel strike, 3-strike suspend, walk-in clash, admin block (no strike + notify), `clear-strikes` audit | `POST /bookings/:id/cancel`, `POST /admin/walk-ins`, `POST /admin/blocks`, `DELETE /admin/blocks/:id`, `POST /admin/users/:id/clear-strikes`, `GET /admin/audit` | `200`, `403`, `409`, `201`, `204`, `200`, `200` | **PASS** | Late cancel (`racer3`, 3D Printer `<60m` ahead): `strikeAdded: true`, strikes `0→1`, `strike` notification. 3 late cancels (`racer5`): strikes `3`, `suspendedUntil` set (+7d), next booking `403 SUSPENDED`. Walk-in clash (`staff` on `racer1` slot): `409 SLOT_TAKEN`; free walk-in `201`, staff cancel `200 admin_cancelled`. Admin block over `racer1`'s `<60m` 3D Printer booking: `201`, `cancelledBookingIds` included it, booking became `admin_cancelled`, `racer1` strikes stayed `0`, `booking_cancelled_by_admin` notification sent; booking blocked slot `409 SLOT_BLOCKED`; block deleted `204`. `clear-strikes` on `racer3` and `racer5`: `200`, strikes `0`, `suspendedUntil: null`, both logged as `user.clear_strikes` in `GET /admin/audit` with exact reasons. |
| B12 | `POST /api/v1/internal/sweep` without secret | `POST /api/v1/internal/sweep` (no header & wrong `X-Cron-Secret`) | `401`, `401` | **PASS** (partial) | Both returned `401 UNAUTHORIZED` (`"Please log in first."`, see Observation B). With-secret test skipped as instructed (secret kept by Alshadh). |
| B13 | CORS allow & refuse | `GET /resources` & `OPTIONS /bookings` with allowed, evil, and localhost origins | `200`/`204` allowed; `403` evil | **PASS** | `https://slotwise-chi-coral.vercel.app`: `GET 200` + `OPTIONS 204` with `Access-Control-Allow-Origin` and `Access-Control-Allow-Headers: Authorization,Content-Type,Idempotency-Key`. `http://localhost:5173`: `GET 200` allowed. `https://evil.example`: `GET 403` and `OPTIONS 403` (`ORIGIN_NOT_ALLOWED`). |
| B14 | Student blocked from all `/admin` routes & never sees `checkInCode` | All 12 `/admin` routes as `student1`; 7 admin-only routes as `staff`; 8 student endpoints scanned | `403` on all 12 & 7; `leak=false` | **PASS** | Every `/admin` route returned `403 FORBIDDEN` for `student1` (and every admin-only route returned `403 FORBIDDEN` for `staff`). Neither the key `checkInCode` nor the rotated Seminar Room 101 code value appeared in any student endpoint (`/auth/me`, `/resources`, `/resources/:id`, `/resources/:id/availability`, `/bookings/me`, `/bookings/:id`, `/waitlist/me`, `/notifications`). Cross-user `GET /bookings/:id` and `cancel` returned `403 FORBIDDEN`; cross-user `POST /notifications/:id/read` returned `404 NOT_FOUND`. |
| B15 | Cold start after sleep | First request (`06:35:19Z`) and post-13m-idle request (`06:51:14Z`) | `200` (`0.281s`), `410` (`0.449s`) | **NOT VERIFIED** | Server was already warm on initial hit (`0.281s`) and stayed warm across the 13-minute gap (`0.449s`), likely below Render's 15-minute sleep threshold or kept awake by an external cron pinging `/internal/sweep` every 5 min. |

### Additional Messy-Case Probes (Deployed)

| Probe | Result | Evidence |
| --- | --- | --- |
| Pagination (`GET /resources?limit=2` + `cursor`) | **PASS** | Page 1: 2 items + `nextCursor`; Page 2: 2 items. |
| Malformed ObjectId (`GET /resources/not-an-id`) | **PASS** | `400 VALIDATION` |
| Malformed JSON (`{bad json`) | **PASS** | `400 VALIDATION` (`"The request body is not valid JSON."`) |
| Invalid enum (`?when=bogus`) & invalid calendar date (`2027-02-30`) | **PASS** | Both `400 VALIDATION` |
| Unknown field injection (`role: "admin"` on `POST /bookings`) | **PASS** | `400 VALIDATION` (`Unrecognized key: "role"`) |
| Regex injection (`GET /admin/users?q=.*`) | **PASS** | `200 {"users":[],"nextCursor":null}` (regex escaped) |
| Oversized payload (`>50kb`) | **PASS** | `413 PAYLOAD_TOO_LARGE` |
| Double cancel (`POST /bookings/:id/cancel` twice) | **PASS** | `409 NOT_CANCELLABLE` |
| Off-grid resource hours (`PATCH` `openTime: "06:30"` on 60m court) & empty `{}` patch | **PASS** | Both `400 VALIDATION` |
| Missing/bad Bearer token | **PASS** | `401 UNAUTHORIZED` |
| Unknown route (`GET /api/v1/nonexistent-route`) | **PASS** | `404 NOT_FOUND` (JSON, no stack trace) |

---

## Bugs Found

### Bug 1 (High — Security): Login rate limit (`429`) bypassed across rotating proxy buckets on Render

- **Impact:** One single client sent 12 consecutive failed logins (1 unknown email + 11 wrong passwords) within ~7 seconds and received **zero `429` responses** — defeating the 10-attempt/15-minute brute-force guard on `/api/v1/auth/login`.
- **Steps to reproduce:**
  1. Wait for a fresh 15-minute window (or target `https://slotwise-acma.onrender.com/api/v1/auth/login`).
  2. Send 12 sequential `POST /api/v1/auth/login` requests from one machine with JSON body `{"email":"student1@campus.test","password":"WrongPassword!"}` (first call with `nobody@campus.test`).
  3. Inspect `ratelimit` response headers on every call.
- **Actual output (`2027-01-01T06:51:15Z–06:51:22Z`):**
  - Unknown email: `401` (`ratelimit: limit=10, remaining=9, reset=900`) — **Bucket A**
  - `#1`: `401` (`remaining=8, reset=900`) — **Bucket A**
  - `#2`: `401` (`remaining=9, reset=900`) — **Bucket B**
  - `#3`: `401` (`remaining=8, reset=899`) — **Bucket B**
  - `#4`: `401` (`remaining=7, reset=899`) — **Bucket B**
  - `#5`: `401` (`remaining=6, reset=898`) — **Bucket B**
  - `#6`: `401` (`remaining=5, reset=898`) — **Bucket B**
  - `#7`: `401` (`remaining=7, reset=896`) — **Bucket A**
  - `#8`: `401` (`remaining=4, reset=897`) — **Bucket B**
  - `#9`: `401` (`remaining=3, reset=896`) — **Bucket B**
  - `#10`: `401` (`remaining=6, reset=894`) — **Bucket A**
  - `#11`: `401` (`remaining=2, reset=895`) — **Bucket B**
  - Follow-up 8 requests immediately drained Bucket B (`remaining=1→0→429×6`, `Retry-After: 879`).
  - ~30s later, `curl -4` (`remaining=9, reset=900`) and `curl -6` (`remaining=8, reset=899`) both hit a **third** fresh bucket (**Bucket C**), ruling out a simple IPv4-vs-IPv6 split.
- **Suspected files and lines:**
  - `backend/src/config.ts#L22` — `TRUST_PROXY_HOPS` defaults to `1`
  - `backend/src/app.ts#L32` — `app.set('trust proxy', config.trustProxyHops)`
  - `backend/src/lib/rate-limit.ts#L8` — `const byIp: Options['keyGenerator'] = (req) => ipKeyGenerator(req.ip ?? '');`
  - `render.yaml#L12-L24` — does not configure `TRUST_PROXY_HOPS`
- **Likely root cause:** Render responses show both Cloudflare (`server: cloudflare`, `cf-ray: ...-BOM`) and Render's origin proxy (`x-render-origin-server: Render`). With `trust proxy = 1`, Express likely peels off only one proxy hop so `req.ip` resolves to a rotating edge/proxy IP instead of the client IP (an ISP/NAT pool could also rotate client IPs, though `curl -4` and `curl -6` sharing Bucket C after 30s points strongly to edge/proxy rotation).
- **Fix request for Claude Code:**
  > Fix Bug 1 (auth rate limit bypassing across multiple buckets on Render). Check `backend/src/config.ts:22`, `backend/src/app.ts:32`, `backend/src/lib/rate-limit.ts:8`, and `render.yaml`. Log `req.ip`, `req.ips`, and the count/shape of `X-Forwarded-For` hops (without logging tokens, passwords, or full PII) on Render to verify the exact proxy hop count behind Cloudflare + Render, then set `TRUST_PROXY_HOPS` accurately in `render.yaml` (and/or key `authLimiter` carefully on the verified client IP, plus consider adding a secondary per-email lockout/throttle so rotating IPs cannot brute-force one account). Verify that 11 consecutive wrong logins from one machine reliably return `429` on #11.

### Bug 2 (Medium — DX / CI): `backend/package-lock.json` is missing optional native platform bindings (`npm ci` fails on npm 11; `npm test` crashes after `npm@10 ci`)

- **Impact:** Fresh checkouts fail `npm ci` on npm 11, and even after falling back to `npx npm@10 ci`, `vitest run` fails to start on `darwin-arm64` because `@rolldown/binding-darwin-arm64@1.6.0` is absent from `package-lock.json` and `node_modules/`.
- **Steps to reproduce:**
  1. Clone the repo and `cd backend` on Node `v26.8.1` / npm `11.19.0`.
  2. Run `npm ci` → fails immediately with `EUSAGE` listing missing `@esbuild/*@0.28.2`, `lightningcss-*@1.33.0`, `@rolldown/binding-*@1.6.0`, `fsevents@2.3.3`, `napi-windows-process-start-time@0.1.0`.
  3. Run `npx --yes npm@10 ci` → exits 0, then run `npm test` → fails immediately with `Error: Cannot find native binding` (`rolldown` looking for `@rolldown/binding-wasm32-wasi` / `darwin-arm64`).
- **Suspected file:** `backend/package-lock.json` (lockfile omitted optional platform packages, matching npm/cli#4828).
- **Fix request for Claude Code:**
  > Regenerate `backend/package-lock.json` cleanly (remove `backend/node_modules` and `backend/package-lock.json`, then run `npm install` on Node 22 LTS / npm 10 or 11 with a single consistent npm version, keeping the `overrides.mongoose.mongodb` pin to `^6.22.0`). Verify that `npm ci`, `npm run build`, and `npm test` all succeed cleanly on both npm 10 and npm 11 without needing manual `--no-save` installs of `@rolldown/binding-*`, `@esbuild/*`, or `lightningcss-*`.

---

## Minor Observations (Not Blocking)

- **Observation A (`backend/src/lib/idempotency.ts#L43-L61`):** Replaying the same `Idempotency-Key` with a *different* request body (`Badminton Court 2`, `09:00–10:00`) returns `200` with the original `Badminton Court 1` booking instead of `409`/`422`. Matches `API.md`'s brief wording, but storing a SHA-256 request hash and rejecting mismatches is safer.
- **Observation B (`backend/src/modules/system/routes.ts#L19`):** `POST /api/v1/internal/sweep` with missing/wrong `X-Cron-Secret` returns `401` with message `"Please log in first."` (reusing `unauthorized()`). Status and code are correct; a cron-specific message (`"Invalid cron secret."`) would be clearer.
- **Observation C (`API.md` path):** `API.md` sits at the repository root, not `docs/API.md` (matches `REPORT.md`).
- **Observation D (`npm audit`):** Reports 2 vulnerabilities in `mongodb` via `mongoose@8.24.15` (`GHSA-qmhq-mh7j-xr7c` critical SRV validation; `GHSA-c5cf-gf4q-92vj` moderate OIDC). Already noted in `REPORT.md` and mitigated by using the `mongodb://` seedlist URI.
- **Observation E (Live race latency):** 50 parallel bookings took `15509 ms` on Render free + Atlas M0 (vs `197 ms` locally) due to transaction retries and network RTT; correctness held (`1×201`, `49×409`).
- **Observation F (`backend/src/modules/waitlist/service.ts#L51`):** `POST /waitlist` allows joining a waitlist on an admin-blocked slot (`201 waiting`), consistent with `admin/blocks.ts#L62` returning offered entries to `waiting` when a block is placed. Worth confirming in frontend UX.
- **Observation G (`backend/src/modules/bookings/service.ts#L121`):** `POST /bookings/:id/check-in` returns `200` immediately when `status === 'checked_in'`, before verifying `code`. Intentional for double-tap idempotency.

---

## Cleanup Performed & Live DB State Left

- All test bookings created on `racer1`–`racer5` and `student2` were cancelled (or admin-cancelled after B9 check-in verification). Verified active bookings across the next 7 days match the 10 pre-existing bookings only:
  - `2027-01-02` (6): `Student One` (Badminton 1 18:00 & 20:00), `Sample Student 3/4/5`, `Paper register guest` (Tennis 08:00)
  - `2027-01-03` (2): `3D Printer` (`Sample Student 7`), `Tennis Court` (`Sample Student 6`)
  - `2027-01-04` (2): `Seminar Room 101` (`Student Two`), `Oscilloscope Bench` (`Sample Student 8`)
- Test block on `3D Printer` (`2027-01-01 13:00–14:00 IST`) was deleted (`204`); slot verified `free`. Pre-existing `Squash Court` block on `2027-01-03` (`6 blocked, 10 free`) untouched.
- Strikes cleared on `racer3` and `racer5` via `POST /admin/users/:id/clear-strikes`; only `student2` retains strikes (`2`, original seeded state), and no user is suspended.
- **Items that cannot be silently undone via API:**
  - `Seminar Room 101`'s `checkInCode` was rotated during B9; re-read/re-print a code if needed for the live demo.
  - Historical `cancelled` / `admin_cancelled` bookings, `expired` waitlist entries, notifications, and audit log entries remain (append-only by design).
  - `student1`'s `2027-01-02 20:00–21:00 IST` booking has a new ID (`6b37498f8f206beba4988758`, replacing `6b3743bc8f206beba4987d3e`).

---

## What Could Not Be Tested

1. **`POST /api/v1/internal/sweep` with valid `X-Cron-Secret` (B12):** Skipped as instructed (secret kept by Alshadh).
2. **True Render cold start after sleep (B15):** Server was already warm on the first request (`0.281s`) and still warm after 13 minutes (`0.449s`). Unable to force sleep while an external cron may be keeping it alive.
3. **Real SMTP email delivery:** No SMTP credentials provided; notification persistence in-app was verified instead.
4. **No-show sweep triggered by real time passing beyond `checkInClosesAt`:** Covered by local Vitest (`test/sweep.test.ts`); not waited out on the live server (would require waiting until after slot end + 15 min window + leaving a real strike on a demo user).
5. **Frontend integration end-to-end:** Out of scope (backend-only test run; no `frontend/` directory on branch `backend`).
