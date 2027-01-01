import { Link } from 'react-router-dom';
import Quotes from '../components/Quotes';
import { buttonClass, Title } from '../components/ui';
import { caseCount, REPO } from '../lib/edgeCases';

const people = [
  [
    'Students',
    'want to know what is free, get a slot without an argument, and not lose it to someone who shouts louder.',
  ],
  [
    'Caretakers and lab assistants',
    'need to see who is next, let in the person from the paper register, and sort things out at the door.',
  ],
  [
    'The sports or lab office',
    'has to close a court for repairs, tell the right people, and deal with those who never show up.',
  ],
] as const;

const versus = [
  [
    'Is it free?',
    'Scroll up through the chat, then ask and wait.',
    'A live timetable, open to everyone.',
  ],
  [
    'Two people want it',
    'Both say "booked". They find out at the court.',
    'One gets it. The other knows at once.',
  ],
  ['Someone does not come', 'The court stays empty.', 'After 15 minutes the next person is asked.'],
  [
    'The court is closed',
    'A message that half the people miss.',
    'Those who booked are told why, with no strike.',
  ],
  [
    'Something goes wrong',
    'Nobody knows who changed what.',
    'Every staff action has a name on it.',
  ],
] as const;

const parts = [
  [
    'The website',
    'React and TypeScript. It works on any phone and asks you to sign in only when you book.',
  ],
  [
    'Our own server',
    'Node, Express and TypeScript. All rules live here, so no app or script can skip them.',
  ],
  [
    'The database',
    'MongoDB with transactions. One unique index decides who owns a slot, not a check that two people can pass.',
  ],
] as const;

export default function About() {
  return (
    <>
      <Title>About Slotwise</Title>
      <p className="max-w-3xl text-xl">
        On our campus, courts, lab benches and seminar rooms were booked in a WhatsApp group and a
        Google Form. Slotwise does that one job properly: one timetable, one owner per slot, and a
        fair answer when things go wrong.
      </p>

      <section className="mt-14">
        <h2 className="mb-5 text-4xl">Who it is for</h2>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {people.map(([who, text], i) => (
            <li
              key={who}
              className={`rounded-card p-6 text-void ${['bg-volt', 'bg-aqua', 'bg-sun'][i]}`}
            >
              <h3 className="mb-3 text-2xl">{who}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="mb-5 text-4xl">Why the group chat fails</h2>
        <p className="mb-5 max-w-3xl">
          A chat shows the order of messages, not the state of a court. A form collects requests,
          but does not say no to the second one. Neither notices an empty court.
        </p>
        <ul className="overflow-hidden rounded-card border border-line bg-card">
          {versus.map(([what, before, after]) => (
            <li
              key={what}
              className="grid grid-cols-1 gap-x-6 gap-y-1 border-t border-line p-5 first:border-0 md:grid-cols-[1fr_1.4fr_1.4fr]"
            >
              <h3 className="text-xl">{what}</h3>
              <p className="text-muted">
                <span className="font-semibold">Before:</span> {before}
              </p>
              <p>
                <span className="font-semibold">Slotwise:</span> {after}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-14">
        <h2 className="mb-5 text-4xl">What people at other colleges say</h2>
        <Quotes />
      </section>

      <section className="mt-14 rounded-[28px] bg-void p-7 text-white md:p-12">
        <h2 className="mb-4 text-4xl">The hard part is the exceptions</h2>
        <p className="mb-6 max-w-2xl text-xl">
          Rain, no-shows, torn code sheets, fake accounts, a caretaker with favourites. We wrote
          down {caseCount} of them, with what we do and what we cannot solve.
        </p>
        <Link to="/edge-cases" className={buttonClass()}>
          Read the edge cases
        </Link>
      </section>

      <section className="mt-14">
        <h2 className="mb-5 text-4xl">How it is built</h2>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {parts.map(([name, text]) => (
            <li key={name} className="rounded-card border border-line bg-card p-6">
              <h3 className="mb-3 text-2xl">{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5">
          <a
            href={REPO}
            target="_blank"
            rel="noreferrer"
            className="inline-block min-h-11 py-2 font-semibold text-electric underline underline-offset-4"
          >
            Code and documentation on GitHub
          </a>
        </p>
      </section>

      <section className="mt-14">
        <h2 className="mb-5 text-4xl">Who made it</h2>
        <p className="max-w-3xl">
          Team Perfectionists, for Dev Duel at Elan and nVision 2027, IIT Hyderabad. Adhitya
          Sreenivas S built the backend and Alshadh S the frontend, with Claude Code, Google
          Antigravity and OpenCode as AI tools. Apart from the quotes above, all people and bookings
          on this site are made up, and the photos are stock pictures, not the real venues.
        </p>
      </section>
    </>
  );
}
