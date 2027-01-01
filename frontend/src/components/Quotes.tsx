const quotes = [
  [
    "This is a really useful solution, i have always wanted to do this myself but just wasn't able to. I would definitely use this over calls and whatsapp anyday. Great idea and well executed. Waiting for this to be in my campus",
    'Krishna, MSAP',
  ],
  ['Wow, if only our college had something like this.', 'Dhanya, SKCET'],
  [
    'This would be very useful not only in my college, but in the whole town. I would much rather book through such a service than have to deal with so many calls and messages',
    'Shivashylee, Krishna University',
  ],
  [
    'I love the idea of such a booking service, would have prevented so many petty fights from taking place.',
    'Roger Prakas, KPR',
  ],
  [
    'We have the hall booking system in our portal. but we seriously need the sports arena booking system in our college, it is getting too crowded and out of control nowadays. Especially with the freshers.',
    'SRM',
  ],
] as const;

/** What people at other colleges said about the idea, word for word. */
export default function Quotes() {
  return (
    <>
      <p className="mb-5 max-w-3xl">
        Reactions to Slotwise, in their own words. They have not used it on their own campus yet.
      </p>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {quotes.map(([text, who], i) => (
          <li key={who} className={i === 0 ? 'md:col-span-2' : ''}>
            <figure
              className={`flex h-full flex-col justify-between gap-5 rounded-card p-6 ${i === 0 ? 'bg-volt text-void' : 'border border-line bg-card'}`}
            >
              <blockquote className="text-lg">“{text}”</blockquote>
              <figcaption className="font-semibold">{who}</figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </>
  );
}
