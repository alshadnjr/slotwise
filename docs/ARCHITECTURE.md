# Slotwise backend architecture

## Overview

```
 Browser (React)      Shared link       cron-job.org
      |                  |                   |  POST /internal/sweep (X-Cron-Secret)
      v                  v                   v
 +------------------------------------------------------+
 | Express app                                          |
 |  CORS, helmet, 50 kb limit > token > rate limits     |
 |  routes.ts    Zod parses the input, nothing else     |
 |  service.ts   all rules, one transaction per change  |
 |  lib/sweep.ts no-shows > expired offers > new offers |
 |               > reminders > emails                   |
 +------------------------------------------------------+
                         |
                         v
        MongoDB replica set (transactions, unique indexes)
```

There is one process and one database. The code is split by subject (`auth`, `resources`, `bookings`,
`waitlist`, `notifications`, `admin`, `system`). Every error passes one handler, which gives it the
shape of the contract and never shows a stack trace.

## Data model

| Collection | Why it looks like this |
| --- | --- |
| **User** | Strikes are a list with date, reason and booking, not a counter, so "3 in the last 30 days" needs no job that resets it, and an admin can see what they clear. |
| **Resource** | Stores only the rules that differ from the defaults, so a changed default reaches everyone. The check-in code is never selected by default, so it cannot slip into a response. |
| **Booking** | Has either a `userId` or a `walkInName`. It is never deleted: its status tells the history. The check-in window is stored, because someone who takes over a slot that has begun gets their own 15 minutes. |
| **SlotClaim** | One document per occupied slot, with a unique index on `(resourceId, slotStart)`. It belongs to a booking, an admin block or an open waitlist offer. |
| **Block** | Who closed what, and why. Its effect is in its claims. |
| **WaitlistEntry** | A partial unique index allows one active entry per person and slot, and any number of old ones. |
| **Notification** | Written in the transaction of the event it reports. `emailPending` is a small outbox for email. |
| **IdempotencyRecord** | Unique per user and key. A TTL index deletes it after 24 hours. |
| **AuditEntry** | Written in the transaction of the staff action, with before and after. |

Times are stored in UTC. Campus time is a fixed +05:30 without daylight saving, so the slot arithmetic
is exact.

## Why two people can never get the same slot

The usual way is "check then insert": look for an overlapping booking, and insert if there is none.
Two requests can both look before either one inserts. Both see a free slot and both book it. A
transaction alone does not help: each works on its own snapshot, and they write different documents,
so MongoDB sees no conflict.

Slotwise does not check. It inserts one `SlotClaim` per slot in the same transaction as the booking,
and the unique index lets one of them exist. The loser gets a duplicate key error, its transaction
rolls back completely, and the answer is `409 SLOT_TAKEN`.

- It holds with several servers, because the database decides and not the process.
- A booking of two slots gets both or neither.
- Blocks, walk-ins and offers use the same claims, so there is one rule and no special case.

This needs one fixed slot grid per resource. So slots count from midnight, `slotMinutes` cannot
change, and an admin can only set opening hours that fall on the grid. Otherwise 17:00 to 18:00 and
17:30 to 18:30 would overlap with two different slot starts.

**Limits per person** have the same race: someone who books five slots at once could pass "at most 2
bookings" five times. Each booking therefore first writes to the user's own document
(`bookingSeq`). Parallel bookings by one person then conflict, and MongoDB runs them one by one. The rule
against two places at one hour relies on the same lock.

**Double taps.** The response is stored under the `Idempotency-Key` in the booking's transaction. A
repeat gets that response with status 200, and the same key for a different request is refused. Failures are not stored, so a retry is a real retry.

## Waitlist

When a slot frees, the oldest waiting person gets an offer for 10 minutes. The offer takes the slot's
claims, so nobody can grab the slot meanwhile. Accepting hands these claims to the new booking.
If the person does nothing, the offer expires and the next one gets it. A suspended person is
skipped and keeps their place.

## Sweep: time-based work on a server that sleeps

`sweep(now)` runs every 60 seconds, before every request on bookings, waitlist, availability and
admin routes, and when the external cron calls. The free host sleeps, and its timer with it. So
nothing depends on the timer: whoever asks next sees the right state.

Any number of sweeps may run at once. Each item changes through `findOneAndUpdate` with its old status
as a condition (`confirmed` to `no_show`), in one transaction with the strike, the released claims and
the notification. The second sweep finds nothing to change. The same condition settles a check-in at
the last second: either the check-in or the no-show happens, never both.

The sweep reads the current state and not events. An offer that was missed because of a crash is
made by the next run.

Email is sent at most once. If the mail service is down, that email is lost, but the notification is
still in the app.

## Abuse and security

- Registration needs a campus domain, and refuses `name+1@` addresses, which share one mailbox. With
  `VERIFY_EMAIL=true` a new account must also enter a 6-digit code from its mailbox before it can book. The
  code is stored as a hash, lasts 15 minutes and allows five tries. Sample domains such as `campus.test` are
  then refused at sign-up, and the seeded demo logins keep working. If the mail service fails, the account is
  let in and the log says so: a fake account for an hour costs less than a campus that cannot sign up.
- Login answers the same for a wrong password and an unknown email.
- Limits in 15 minutes: 10 failed logins per account, 50 failed logins and 20 new accounts per IP. And 60
  writes per minute per user. Successful logins do not count, because a hostel shares one address. The limit
  per account does not depend on the IP, which a hosting proxy can hide. Its price: someone can delay another
  person's login by failing on purpose.
- Unknown fields are refused, so nobody can send `role: "admin"` or a query object.
- The user is read from the database on every request, so a new role or a suspension works at once.
- The CORS list decides which websites can call the API. An unknown origin gets 403.
- Tokens, passwords and the cron secret are removed from the logs.

## What breaks first at 10 times the users

1. **The sweep in the request path.** It scans due items on many requests. Move it to a queue worker
   with delayed jobs (for example BullMQ), one per check-in deadline and offer. The conditional
   updates stay as they are.
2. **Availability reads.** Everyone reloads the same day. Cache each resource and day for a few
   seconds, and clear it when a claim changes. A stale read is harmless: the index still decides.
3. **The free tiers.** Atlas M0 shares its CPU and limits connections, and Render's free plan sleeps.
   Move Atlas up a tier and run two always-on servers. The booking logic needs no change for that.
4. **Rate limits** are counted in memory per server. With two servers they need a shared store such as
   Redis.
5. **Popular slots.** Many people booking one slot at the same second cause transaction retries. A quick
   look at the claims first would turn most of them away early, with the index still as the guard.
