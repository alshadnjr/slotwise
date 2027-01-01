# Slotwise: project documentation

Dev Duel, Round 1. Team Perfectionists: Adhitya Sreenivas S and Alshadh S.
Focus area: **booking shared resources**, without double bookings or no-shows.

## 1. The workflow and who uses it

The workflow is one sentence long: *someone wants a court, a lab bench or a seminar room for an hour.* On our
campus it runs through a WhatsApp group, a Google Form and a paper register at the desk.

| Who | What they do today | What they need |
| --- | --- | --- |
| **Student** | Scrolls the chat, asks "is court 2 free?", posts "booked 6 to 7" | To see what is free, and a booking that holds |
| **Caretaker, lab assistant** | Keeps a paper register, settles arguments at the door | To see who is next, add people from paper, overrule |
| **Sports or lab office** | Posts "court closed tomorrow" and hopes people read it | To close a place, tell those affected, act on repeated no-shows |

The three kinds of places differ: courts and lab equipment go by the hour, rooms by the half hour, and each
place can have its own limits.

## 2. Why the current way fails

| What happens | Why chat, form and paper cannot fix it | Slotwise |
| --- | --- | --- |
| Two people claim 6 PM | A chat shows the order of messages, not who owns a slot. A form accepts both answers. | One claim per slot, enforced by the database |
| Nobody knows what is free | The answer is spread over messages, form rows and a register | One live timetable, no sign-in |
| People book and do not come | Nothing notices an empty court, and nothing follows | Check-in, release after 15 minutes, strikes |
| Somebody cancels | The message is read by whoever happens to look | The first person waiting is offered the slot |
| The court is closed for repairs | Half the people miss the message | Affected bookings are cancelled with a reason and no strike |
| An argument about who changed what | There is no record | An audit log with a name and a time for every staff action |

### Would people switch?

Only if it is faster than the chat on the first day, and if it does not need everyone to join.

- **No account to look.** A link to a court can be pasted into the old group. It answers the most common
  question, "is it free?", on its own.
- **It works with part of the campus.** The caretaker adds paper bookings as walk-ins, which follow the same
  clash rule, so the timetable is right even when half the players never open the app.
- **The caretaker gains something too:** fewer arguments, and a list of who is next.

What we cannot promise: if the desk does not enter paper bookings, the timetable is wrong for those slots. The
caretaker is the one person who has to switch.

### What people at other colleges say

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

## 3. The solution

**A student** opens the timetable, taps a free slot and books. At the venue they type the printed code. If the
slot is taken, they see the next free times and can join the waitlist. If it opens, they have 10 minutes to
accept.

**The caretaker** sees the day on one timeline, adds walk-ins, checks people in by hand, and changes the code
when it has been shared.

**The office** blocks hours after seeing who is affected, sets limits per place, clears unfair strikes, and
reads the log and the numbers.

### The rules, and why

| Rule (default) | Reason |
| --- | --- |
| At most 2 open bookings and 120 minutes a day per type of place | Early birds should not take every evening |
| No two places at the same hour | Nobody can be in both |
| Check-in from 10 minutes before to 15 minutes after the start | Late enough for a class that runs over, early enough to save the rest of the hour |
| Missed booking or cancelling less than 60 minutes before: one strike | This late, hardly anyone else can use the slot |
| No strike in the first 5 minutes after booking | A mistap is not misuse |
| 3 strikes in 30 days: no booking for 7 days | It ends by itself, and the office can end it sooner |
| An offer lasts 10 minutes and holds the slot | A real offer, but nobody can block the line |

## 4. The messy parts

The full list, 21 situations with the answer, the reason, the limit and a link to the code, is on the site at
[/edge-cases](https://slotwise-chi-coral.vercel.app/edge-cases). The ones we find most interesting:

- **Two requests in the same moment.** "Check, then insert" lets both pass. We only insert, and a unique index
  refuses the second. The same claim protects bookings, walk-ins, blocks and waitlist offers.
- **One person against their own limit.** Five parallel bookings could each count the old total. Every booking
  first writes to the person's own record, so they run one after another.
- **The signal drops after tapping Book.** Each attempt carries a key. A repeat returns the first booking.
- **A sleeping server.** Free hosting stops when nobody visits, and its timers stop too. So no-shows and
  offers are also settled before each answer that depends on them.
- **Check-in in the last second.** The check-in and the no-show both require an untouched booking, so only one
  of them can happen.
- **Guessing passwords on a shared network.** A hostel shares one address, so a strict limit per address locks
  out everybody. We count failures per account, and allow more per address.

## 5. Architecture

A React site, an Express API and a MongoDB replica set. One process, split by subject (`auth`, `resources`,
`bookings`, `waitlist`, `notifications`, `admin`). Input is parsed at the edge, rules live in services, and each
change is one transaction together with its notification and its audit entry.

The data model, each design choice and **what breaks first with 10 times the users** are in
[ARCHITECTURE.md](ARCHITECTURE.md). The endpoints are in [API.md](../API.md).

## 6. Limits we accept

- **A shared code.** A photo of the sheet allows a check-in from bed until staff change the code. Location or a
  camera scan would be stricter, but both can be faked and both cost permissions. We chose paper.
- **Several accounts.** Only campus addresses can register, and `name+1@` addresses are refused. With a
  mail service connected, a new address must also be confirmed with an emailed code (`VERIFY_EMAIL`). If that
  service is down, new accounts are let in without one, so that no real student is locked out.
- **People who never look.** Without a mail service they see reminders and offers only in the app. The line moves
  on without them.
- **A night-time offer** also lasts only 10 minutes.
- **Favouritism at the desk** is logged, not prevented.
- **A lifted block** does not bring cancelled bookings back.

## 7. Answers to the judging questions

### Problem and workflow understanding

**Who exactly uses this workflow today, and what breaks?**

Three groups touch every booking. *Students* look for a free court, lab bench or room. *Caretakers and lab
assistants* run the place and keep the paper register. *The sports or lab office* closes places and deals with
complaints. Today they share a WhatsApp group, a Google Form and a paper register, and none of the three knows
what the other two say. This is how a booking breaks:

1. **Asking.** A student asks "is court 2 free?" and waits. The true answer is spread over the chat, the form and
   the register.
2. **Claiming.** Two students post "booked 6 to 7". The chat keeps both messages and the form keeps both rows.
   Nothing says no, so they find out at the court.
3. **Arriving.** One group does not come. Nobody notices, the court stays empty, and someone who wanted it
   stayed in the hostel.
4. **Changing.** The office closes the court for repairs. Half the people miss the message and come anyway.
5. **Arguing.** The caretaker has to decide with no record of who was first or who changed what.

**Would they really switch from the group chat or form? Why?**

We think so, for three reasons, and with one condition.

- **It is faster on the first day.** Seeing what is free takes one link and no account. That link can be pasted
  into the old group, so nobody has to leave the group to start.
- **It gives something the chat cannot:** a booking that is final, and a place in line when the slot is taken.
- **It does not need everyone.** The caretaker adds people from paper as walk-ins under the same clash rule, so
  the timetable stays right when only some students use it.

The condition is the caretaker. If the desk does not enter paper bookings, the timetable is wrong for those
slots. That is why the desk gets its own gains: one timeline, fewer arguments and a log that backs its decisions.
The [reactions above](#what-people-at-other-colleges-say) point the same way: people name the calls, the
messages and the fights as what they want to be rid of. We have not run it on a campus yet, so this is a reasoned
expectation and not a measured result.

### Technical execution

**Is the app functional and deployed?**

Yes. The [site](https://slotwise-chi-coral.vercel.app) runs on Vercel, the
[API](https://slotwise-acma.onrender.com/api/v1/health) on Render and the database on MongoDB Atlas. Anyone can
browse without an account, and the sign-in page has demo accounts for a student, the caretaker and the office.
The free server sleeps when nobody visits, so the first load can take about a minute. The site says so while you
wait.

**Are the backend, data model and code well structured?**

- **Backend.** One Express and TypeScript service, split by subject: `auth`, `resources`, `bookings`,
  `waitlist`, `notifications`, `admin`. Input is checked with Zod at the edge, rules live in services, and each
  change is one transaction with its notification and its audit entry.
- **Data model.** The centre is the *slot claim*: one document per place and start time, with a unique index. A
  booking, a walk-in, a block and a waitlist offer all need a claim. So there is one rule against clashes
  and not four.
- **Code.** TypeScript in strict mode, lint, and a written [API contract](../API.md) that both halves were built
  against. GitHub runs all checks on every pull request: backend tests against a real MongoDB replica set,
  frontend unit tests, and browser tests on a phone and a desktop size. Results are in
  [REPORT.md](../REPORT.md), and each design choice is explained in [ARCHITECTURE.md](ARCHITECTURE.md).

**Does the complete workflow work end to end?**

Yes: see a free slot, book it, get a reminder in the app, check in with the code from the venue, or cancel and
let the next person have it. If nobody checks in, the slot is released after 15 minutes, the person gets a strike
and the first in line gets an offer. The caretaker can do each step by hand, and the office can block hours and
undo strikes. Automated tests cover these paths.

### Handling the messy parts

**Double bookings, race conditions, duplicate or fake entries**

- **Double bookings and races.** We do not check first and save later, because two people can both pass a check.
  We only insert, and the unique index refuses the second. In our race test 50 people ask for one slot at the
  same moment: one booking is made and 49 are refused. It gave the same result locally and on the live server
  ([TEST-REPORT.md](../TEST-REPORT.md)), and you can repeat it with `npm run race`.
- **Racing your own limit.** Someone who sends five bookings at once cannot pass the limit of two, because
  bookings by one person run one after another.
- **Duplicates.** Each attempt carries a key. Tapping twice, or retrying after the signal drops, returns the
  first booking and does not make a second.
- **Fake entries.** Sign-up needs an address on the campus domain, and `name+1@` tricks are refused. That alone
  does not prove that the mailbox exists. A code sent by email does, and it is built, but it is not switched on in
  the demo, where the sample addresses have no mailboxes.

**Trust between strangers, spam and abuse, admin overrides**

- **Trust.** Nobody has to believe a message. The timetable shows who owns a slot only to staff, and others just
  see that it is booked. Being there is proven with a code printed at the venue.
- **Spam and abuse.** Two open bookings and 120 minutes a day per type of place, no two places at one hour, and
  three strikes in 30 days pause booking for a week. Failed logins, sign-ups and writes are rate limited.
- **Overrides.** The caretaker can add, cancel and check in. The office can block hours, after seeing who is
  affected, and clear a strike that was unfair. Every override needs a reason or leaves a name and a time in the
  audit log. This does not prevent favouritism, but makes it visible.

**Notifications and users who don't respond**

The app tells people about confirmed bookings, reminders 30 minutes before, waitlist offers, cancellations by the
office and strikes. We assume that some will never look, so nothing waits for them:

- No check-in within 15 minutes: the slot is released and offered to the next person.
- No answer to an offer within 10 minutes: it moves on, and at the end of the line the slot is free for everyone.
- Nobody online at all: the next visitor's request settles everything that is overdue, so a sleeping server does
  not leave old offers behind.

Today these messages appear inside the app. Sending them by email as well is built, but needs a mail service to
be connected, and we have not sent real email yet.

### Usability

**Can a non-technical student use it without instructions?**

That is what we designed for. Free, booked and closed slots differ in colour, pattern and words. Booking is: tap
a slot, tap *Book*. When something is refused, the message says what to do next, for example other free times or
the waitlist, and not an error code. Small "i" buttons explain a rule at the place where it matters, and a
warning comes before a cancellation that costs a strike. We have not yet watched a group of students use it for
the first time, and that is the next thing we would do.

**Does it work well on a phone?**

Yes, it was designed for the phone first: large touch targets, a tab bar within reach of the thumb, swiping
between days, and a booking sheet that opens from the bottom. Every page is tested automatically at phone size
for sideways scrolling and for accessibility problems, and people who turn off motion get a calm version. These
tests use a simulated phone. We have not tested every real phone or browser.

## 8. Setup, stack and AI tools

See the [README](../README.md).
