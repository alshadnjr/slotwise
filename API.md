# Slotwise API contract v1.1

Frontend (Alshadh S) and backend (Adhitya Sreenivas S) both build to this file.
Change it only by a commit that both of you agree on, and bump the version line.

## Basics
- Base URL: {BACKEND_URL}/api/v1   (local: http://localhost:4000/api/v1)
- JSON in and out. Times are ISO 8601 strings in UTC, e.g. "2027-01-05T11:30:00.000Z".
  The campus time zone is Asia/Kolkata; the frontend shows local time.
- Auth: header  Authorization: Bearer <token>  (JWT, 7 days). Marked [auth], [staff], [admin].
  Roles: student < staff < admin. staff = caretaker or lab assistant. admin = sports or lab office.
- Every error has this shape, with an HTTP status that matches:
  { "error": { "code": "SLOT_TAKEN", "message": "Someone booked this slot first.", "details": {} } }
- Lists are newest first unless stated. Pagination: ?limit=20&cursor=<id>, response has "nextCursor".

## Shapes
User         { id, name, email, role, strikes, suspendedUntil: string|null, emailVerified }
Resource     { id, name, type: "court"|"equipment"|"room", location, slotMinutes, openTime: "06:00",
               closeTime: "22:00", isActive,
               rules: { maxAdvanceDays, maxActivePerUser, maxMinutesPerDay, lateCancelMinutes } }
Slot         { start, end, status: "free"|"booked"|"mine"|"blocked"|"past", waitlistCount }
Booking      { id, resourceId, resourceName, userId, userName, start, end,
               status: "confirmed"|"checked_in"|"cancelled"|"no_show"|"admin_cancelled",
               source: "app"|"walk_in", checkInOpensAt, checkInClosesAt, createdAt }
WaitlistEntry{ id, resourceId, resourceName, start, end, position,
               status: "waiting"|"offered"|"accepted"|"expired"|"cancelled", offerExpiresAt: string|null }
Notification { id, type: "booking_confirmed"|"reminder"|"waitlist_offer"|"booking_cancelled_by_admin"|
               "no_show"|"strike"|"suspended", title, body, read, createdAt, link: string|null }
Block        { id, resourceId, start, end, reason, createdBy }
AuditEntry   { id, actorId, actorName, action, targetType, targetId, reason, createdAt }

## Auth
POST /auth/register          {name, email, password}            -> 201 {user, token}
     400 VALIDATION (also for an address with +) | 403 EMAIL_DOMAIN_NOT_ALLOWED | 409 EMAIL_TAKEN
     With VERIFY_EMAIL=true the user starts with emailVerified: false and gets a 6-digit code by email.
     If the code cannot be sent, the user starts with emailVerified: true.
POST /auth/verify-email [auth]  {code}                          -> 200 {user}
     400 EMAIL_CODE_INVALID (wrong, older than 15 minutes, or five tries used)
POST /auth/resend-code [auth]                                   -> 204 | 429 RATE_LIMITED (once a minute)
POST /auth/login             {email, password}                  -> 200 {user, token}
     401 INVALID_CREDENTIALS | 429 RATE_LIMITED (10 failures per account or 50 per address in 15 minutes)
GET  /auth/me [auth]                                            -> 200 {user}

## Resources and availability (no login needed, so a link can be shared in the old group)
GET  /resources?type=court|equipment|room                       -> 200 {resources: Resource[]}
GET  /resources/:id                                             -> 200 {resource}
GET  /resources/:id/availability?date=YYYY-MM-DD                -> 200 {resourceId, date, slots: Slot[]}
     "mine" only appears when a token is sent. 404 NOT_FOUND | 400 VALIDATION

## Bookings
POST /bookings [auth]   header Idempotency-Key: <uuid>          -> 201 {booking}
     body {resourceId, start, end}   (start and end on slot boundaries, one or more slots)
     Same Idempotency-Key again returns the first result with 200, never a second booking.
     The same key for a different request is refused: 409 IDEMPOTENCY_KEY_REUSED.
     409 SLOT_TAKEN | 409 SLOT_BLOCKED | 403 SUSPENDED | 403 EMAIL_NOT_VERIFIED |
     422 RULE_VIOLATION details {rule: "maxAdvanceDays"|"maxActivePerUser"|"maxMinutesPerDay"|
         "outsideHours"|"inPast"|"notOnSlotBoundary"|"twoPlacesAtOnce"}
GET  /bookings/me?when=upcoming|past [auth]                     -> 200 {bookings: Booking[]}
GET  /bookings/:id [auth, owner or staff]                       -> 200 {booking}
POST /bookings/:id/cancel [auth, owner]   {reason?}             -> 200 {booking, strikeAdded: boolean}
     strikeAdded is true when cancelled less than lateCancelMinutes before start, except in the
     first 5 minutes after booking.
     409 NOT_CANCELLABLE
POST /bookings/:id/check-in [auth, owner]  {code}               -> 200 {booking}
     The code is printed at the court or lab bench; staff can rotate it.
     400 CHECKIN_CODE_INVALID | 409 CHECKIN_NOT_OPEN | 409 CHECKIN_CLOSED

## Waitlist
POST   /waitlist [auth]  {resourceId, start, end}               -> 201 {entry}
       409 SLOT_FREE (book it instead) | 409 ALREADY_WAITING | 403 SUSPENDED |
       403 EMAIL_NOT_VERIFIED
GET    /waitlist/me [auth]                                      -> 200 {entries: WaitlistEntry[]}
POST   /waitlist/:id/accept [auth, owner]                       -> 201 {booking}
       410 OFFER_EXPIRED | 409 NOT_OFFERED
DELETE /waitlist/:id [auth, owner]                              -> 204

## Notifications
GET  /notifications?unread=true [auth]                          -> 200 {notifications, unreadCount}
POST /notifications/:id/read [auth]                             -> 204
POST /notifications/read-all [auth]                             -> 204

## Staff and admin
GET    /admin/bookings?date=YYYY-MM-DD&resourceId= [staff]      -> 200 {bookings: Booking[]}
POST   /admin/walk-ins [staff]  {resourceId, start, end, name, note?}  -> 201 {booking}
       For people who booked on paper or at the desk. Same clash rules as POST /bookings.
POST   /admin/bookings/:id/check-in [staff]                     -> 200 {booking}
POST   /admin/bookings/:id/cancel [staff]  {reason}             -> 200 {booking}   (no strike, user told)
POST   /admin/blocks [admin]  {resourceId, start, end, reason}  -> 201 {block, cancelledBookingIds}
GET    /admin/blocks [admin]                                    -> 200 {blocks: Block[]}   (not over yet, next first)
DELETE /admin/blocks/:id [admin]                                -> 204
GET    /admin/users?q= [admin]                                  -> 200 {users: User[]}
POST   /admin/users/:id/clear-strikes [admin]  {reason}         -> 200 {user}
PATCH  /admin/resources/:id [admin]  {rules?, isActive?, openTime?, closeTime?} -> 200 {resource}
POST   /admin/resources/:id/rotate-code [staff]                 -> 200 {checkInCode}
GET    /admin/audit?limit=50 [admin]                            -> 200 {entries: AuditEntry[]}
GET    /admin/stats?from=YYYY-MM-DD&to=YYYY-MM-DD [admin]       -> 200 {bookings, noShowRate,
       utilisation, waitlistFills, lateCancels}
Every staff and admin write needs a reason where shown and writes one AuditEntry.

## System
GET  /health                                                    -> 200 {ok: true, db: "up"}
POST /internal/sweep   header X-Cron-Secret                     -> 200 {noShows, offersExpired,
     offersMade, remindersSent}    401 when the secret is wrong.

## Demo accounts (seed data only, never real students)
student1@campus.test / Demo@1234   student2@campus.test / Demo@1234
staff@campus.test / Demo@1234      admin@campus.test / Demo@1234
