/** Every statement here describes what the code does. `code` is where a reader can check it. */
export interface EdgeCase {
  id: string;
  title: string;
  /** What we do about it. */
  answer: string;
  /** Why it is done this way and not another. */
  why: string;
  /** What this does not solve. */
  limit?: string;
  code: string;
}
export interface EdgeGroup {
  id: string;
  name: string;
  tone: string;
  cases: EdgeCase[];
}

export const REPO = 'https://github.com/AdhityaSreenivas/slotwise';
export const codeLink = (path: string) => `${REPO}/blob/main/${path}`;

export const groups: EdgeGroup[] = [
  {
    id: 'fair',
    name: 'Everyone wants 6 PM',
    tone: 'bg-volt text-void',
    cases: [
      {
        id: 'same-slot',
        title: 'Fifty people tap the same slot in the same second',
        answer:
          'One gets it. The others are told at once, see the next free times and can join the waitlist.',
        why: 'We do not check first and book second, because two people can both pass the check. The database refuses a second claim on a slot, so there is nothing to race against. Staff entries and blocked hours go through the same guard.',
        code: 'backend/src/modules/bookings/claims.ts',
      },
      {
        id: 'two-courts',
        title: 'One person books both courts for the same hour',
        answer:
          'The second booking is refused. Nobody can be in two places, so nobody can hold two places.',
        why: 'On top of that, each person holds at most 2 upcoming bookings and 120 minutes a day per type of place, so the early birds cannot take the whole week.',
        limit: 'A group of friends can still book one court each.',
        code: 'backend/src/modules/bookings/rules.ts',
      },
      {
        id: 'burst',
        title: 'A script sends ten bookings at once to slip past the limit',
        answer:
          'They are handled one after another for that account, so the third one already sees the first two.',
        why: 'If they ran side by side, each would count the old total and all ten would pass. There is also a cap of 60 changes a minute per account.',
        code: 'backend/src/modules/bookings/rules.ts',
      },
      {
        id: 'mistap',
        title: 'You tap the wrong time, and it starts in 20 minutes',
        answer: 'Cancel within 5 minutes of booking and there is no strike.',
        why: 'The late-cancel strike is for people who sit on a slot, not for a slipped thumb.',
        code: 'backend/src/modules/bookings/service.ts',
      },
    ],
  },
  {
    id: 'silent',
    name: 'People who do not show up or reply',
    tone: 'bg-sun text-void',
    cases: [
      {
        id: 'no-show',
        title: 'Booked, and never came',
        answer:
          'Fifteen minutes after the start the slot is released, they get a strike, and the first person waiting is offered the rest of it.',
        why: 'Three strikes in 30 days pause booking for a week. Whoever takes over gets their own 15 minutes to arrive, or they would be a no-show the moment they accept.',
        code: 'backend/src/modules/bookings/no-shows.ts',
      },
      {
        id: 'silent-offer',
        title: 'It is your turn on the waitlist, but you are in a lecture',
        answer:
          'The slot is held for you for 10 minutes. Then it moves to the next person, and if nobody wants it, it is free for everyone.',
        why: 'During those 10 minutes nobody can grab it, so an offer is a real offer. And someone who never opens the app cannot block the line.',
        limit:
          'An offer made at 3 AM also runs out after 10 minutes. Offers also go out by email once the campus connects a mail service.',
        code: 'backend/src/modules/waitlist/offers.ts',
      },
      {
        id: 'empty-court',
        title: 'The court is empty, nobody is waiting, and the hour has begun',
        answer: 'The caretaker can hand it to whoever is standing there, as a walk-in.',
        why: 'That person is at the desk, so they count as present and no code is needed.',
        code: 'backend/src/modules/admin/bookings.ts',
      },
      {
        id: 'last-second',
        title: 'You check in at the very second your time runs out',
        answer:
          'Either the check-in counts or the no-show does. Never both, and never a strike for someone who is in.',
        why: 'Both change the booking only if it is still waiting for a check-in, so the first one wins and the second finds nothing to change.',
        code: 'backend/src/modules/bookings/check-in.ts',
      },
    ],
  },
  {
    id: 'trust',
    name: 'Strangers, fakes and shortcuts',
    tone: 'bg-pulse text-void',
    cases: [
      {
        id: 'remote-check-in',
        title: 'Checking in from the hostel bed',
        answer:
          'Check-in needs the 6-character code printed at the venue, and works only from 10 minutes before to 15 minutes after the start.',
        why: 'A code on paper needs no camera, no location permission and no gate. Staff can change it in one tap, and the old one stops working at once.',
        limit:
          'If someone posts a photo of the sheet in the group, that code works until staff change it.',
        code: 'backend/src/modules/bookings/check-in.ts',
      },
      {
        id: 'many-accounts',
        title: 'One person makes five accounts to get around the limits',
        answer:
          'Only campus addresses can sign up, name+1@ tricks are refused, and the campus can require a code sent to the address before the first booking.',
        why: 'Every limit counts per account, so an account has to mean one person.',
        limit:
          'The code needs a connected mail service. If that service is down, we let new accounts in without a code, so that no real student is locked out.',
        code: 'backend/src/modules/auth/verification.ts',
      },
      {
        id: 'guessing',
        title: 'Someone keeps guessing your password',
        answer:
          'After 10 wrong tries in 15 minutes the account stops accepting logins for a while, even if every guess comes from a different address.',
        why: 'Correct logins do not count. A whole hostel shares one internet address, so a plain limit per address would lock out everybody on the Wi-Fi.',
        limit: 'Someone could do this on purpose to delay your login by up to 15 minutes.',
        code: 'backend/src/lib/rate-limit.ts',
      },
      {
        id: 'who-booked',
        title: 'Who is playing at 7? Asking for a friend',
        answer: 'Students see that a slot is booked, never by whom. Names are for staff only.',
        why: 'A public timetable with names would tell anyone where a person will be, and when.',
        code: 'backend/src/modules/resources/service.ts',
      },
    ],
  },
  {
    id: 'half',
    name: 'Only half the campus uses the app',
    tone: 'bg-aqua text-void',
    cases: [
      {
        id: 'paper',
        title: 'People still sign the paper register',
        answer:
          'The caretaker adds them as a walk-in with just a name. The slot shows as booked for everyone else.',
        why: 'Walk-ins follow the same rule as the app: if the slot is taken, it is taken, whoever asks.',
        limit: 'An entry that stays on paper is invisible to us until someone types it in.',
        code: 'backend/src/modules/admin/bookings.ts',
      },
      {
        id: 'group-chat',
        title: 'The group chat does not go away',
        answer:
          'Paste a link to any court in it. It opens the live timetable with no app and no sign-in.',
        why: 'People switch when the new thing answers their question faster than the old one. "Is court 2 free?" now has a link as its answer.',
        code: 'backend/src/modules/resources/routes.ts',
      },
      {
        id: 'torn-sheet',
        title: 'The sheet with the code is gone',
        answer:
          'Staff can check you in by hand, and can make a new code to print. Nobody gets a strike for a missing sheet if the desk is told in time.',
        why: 'Any rule that depends on a piece of paper needs a person who can overrule it.',
        code: 'backend/src/modules/admin/bookings.ts',
      },
    ],
  },
  {
    id: 'office',
    name: 'When the office steps in',
    tone: 'bg-electric text-white',
    cases: [
      {
        id: 'rain',
        title: 'It rains on the tennis court, with four people booked',
        answer:
          'The admin sees who is affected before confirming. Their bookings are cancelled with the reason and without a strike.',
        why: 'People with an open offer go back to waiting, and get it again if the block is lifted.',
        limit: 'Lifting a block does not bring cancelled bookings back. People book again.',
        code: 'backend/src/modules/admin/blocks.ts',
      },
      {
        id: 'unfair-strike',
        title: 'The strike was not your fault',
        answer:
          'The sports office can clear strikes and end a pause at once. A reason is required.',
        why: 'Automatic rules will be wrong sometimes. The log keeps what was cleared, by whom and why.',
        code: 'backend/src/modules/admin/service.ts',
      },
      {
        id: 'favourites',
        title: 'The caretaker helps their friends',
        answer:
          'Every walk-in, manual check-in, cancellation and new code is logged with a name and a time. Staff cannot clear strikes or block hours, only admins can.',
        why: 'The log entry is saved together with the action, so one cannot exist without the other.',
        limit: 'The log shows favouritism, it does not prevent it. Someone has to read it.',
        code: 'backend/src/lib/audit.ts',
      },
    ],
  },
  {
    id: 'tech',
    name: 'When the technology lets you down',
    tone: 'bg-void text-white',
    cases: [
      {
        id: 'lost-signal',
        title: 'The signal drops just as you tap Book',
        answer:
          'Tap again. If the first tap went through you get that same booking back, not a second one.',
        why: 'Each booking attempt carries its own key. The server remembers it for a day and repeats its answer. The same key with a different slot is refused.',
        code: 'backend/src/lib/idempotency.ts',
      },
      {
        id: 'asleep',
        title: 'The server was asleep when a slot should have been released',
        answer:
          'It catches up before it answers. Whoever opens the app next sees the correct timetable.',
        why: 'Free hosting sleeps when nobody visits, and a timer sleeps with it. So nothing relies on the timer alone.',
        limit:
          'The first visit after a sleep can take about a minute. If the server is down during your check-in, ask the office to clear the strike.',
        code: 'backend/src/lib/sweep.ts',
      },
      {
        id: 'time-zone',
        title: 'Your phone is set to another time zone',
        answer: 'Every time on screen is campus time, whatever the phone thinks.',
        why: 'Six in the evening has to mean the same hour for the person who books and the person at the desk.',
        code: 'frontend/src/lib/time.ts',
      },
    ],
  },
];

export const caseCount = groups.reduce((sum, group) => sum + group.cases.length, 0);
