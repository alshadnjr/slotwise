import { ArrowRight, CheckFat, Eyes, HandTap, Password, Timer } from '@phosphor-icons/react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { useEffect, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useFreeSlots, useResources } from '../api/hooks';
import Hero3D from '../components/Hero3D';
import Magnetic from '../components/Magnetic';
import Quotes from '../components/Quotes';
import { Button, buttonClass, Rolling, Skeleton } from '../components/ui';
import { iconFor, kinds } from '../lib/kinds';
import { photoFor, photos } from '../lib/photos';
import { duration, still } from '../styles/motion';

gsap.registerPlugin(ScrollTrigger, SplitText);

const chat = [
  ['is court 2 free?', 0],
  ['I booked it!', 1],
  ['no I did', 0],
  ['I said first', 1],
  ['who has the form link?', 0],
  ['we are already here...', 1],
] as const;
// The finished timetable: volt, haze and aqua cells.
const cells = Array.from({ length: 30 }, (_, i) => (i % 7 === 3 ? 2 : (i * 5) % 3 === 1 ? 1 : 0));
const cellLooks = ['bg-volt', 'hatch', 'bg-aqua'];
const dots = Array.from({ length: 50 }, (_, i) => {
  const angle = i * 2.4; // golden angle, so they spread evenly
  const reach = 0.62 + ((i * 37) % 10) / 26;
  return { x: 50 + Math.cos(angle) * reach * 46, y: 50 + Math.sin(angle) * reach * 46 };
});

const steps = [
  {
    title: "See what's free",
    text: 'Every court, lab bench and room. No sign in.',
    Icon: Eyes,
    tone: 'bg-volt text-void',
  },
  {
    title: 'Book in two taps',
    text: 'Tap a slot. Tap book. Done.',
    Icon: HandTap,
    tone: 'bg-pulse text-void',
  },
  {
    title: 'Check in with a code',
    text: 'Type the code at the venue. No-shows free the slot.',
    Icon: Password,
    tone: 'bg-aqua text-void',
  },
];

const messy = [
  ['Checking in from the hostel bed', 'remote-check-in'],
  ['It rains, with four people booked', 'rain'],
  ['Your turn, but you are in a lecture', 'silent-offer'],
  ['The signal drops as you tap Book', 'lost-signal'],
] as const;

const tones = {
  aqua: 'bg-aqua text-void',
  void: 'bg-void text-white',
  paper: 'bg-paper text-ink',
  electric: 'bg-electric text-white',
  sun: 'bg-sun text-void',
};
/** A full-width block. Its colour wipes up over the section before it. */
function Block({
  tone,
  className = '',
  children,
}: {
  tone: keyof typeof tones;
  className?: string;
  children: ReactNode;
}) {
  const [bg, text] = tones[tone].split(' ');
  return (
    <section
      className={`relative overflow-hidden px-5 py-18 md:px-10 md:py-30 ${text} ${className}`}
    >
      <div aria-hidden className={`wipe absolute inset-0 ${bg}`} />
      <div className="relative mx-auto max-w-6xl">{children}</div>
    </section>
  );
}

const tiltCard = (e: PointerEvent<HTMLElement>) => {
  if (e.pointerType !== 'mouse' || still()) return;
  const box = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width - 0.5;
  const y = (e.clientY - box.top) / box.height - 0.5;
  e.currentTarget.style.transform = `perspective(900px) rotateX(${-y * 12}deg) rotateY(${x * 12}deg)`;
};
const untilt = (e: PointerEvent<HTMLElement>) => (e.currentTarget.style.transform = '');

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const resources = useResources();
  const list = resources.data ?? [];
  const days = useFreeSlots(list.map((r) => r.id));
  const ready = list.length > 0;

  useLayoutEffect(() => {
    const media = gsap.matchMedia(root);
    media.add(
      { full: '(prefers-reduced-motion: no-preference)', wide: '(min-width: 768px)' },
      (context) => {
        const { full, wide } = context.conditions!;
        if (!full) return;
        const host = root.current!;
        host.classList.add('cinema');
        const lenis = new Lenis();
        lenis.on('scroll', ScrollTrigger.update);
        const raf = (t: number) => lenis.raf(t * 1000);
        gsap.ticker.add(raf);
        const amp = wide ? 1 : 0.5;
        const all = (q: string) => gsap.utils.toArray<HTMLElement>(q);

        // S1: a pixel becomes the horizon, then the words stand up on it.
        gsap.fromTo(
          '.horizon',
          { scaleX: 0.002 },
          { scaleX: 1, duration: 0.5, ease: 'expo.inOut' },
        );
        const split = SplitText.create('h1', {
          type: 'words,chars',
          mask: 'words',
          wordsClass: 'word',
        });
        gsap.from(split.chars, {
          yPercent: 120,
          rotateX: 60,
          stagger: 0.025,
          delay: 0.3,
          duration: 0.8,
          ease: 'expo.out',
        });
        gsap.from('.argue i', { scaleX: 0, delay: 1.1, duration: 0.5, ease: 'expo.out' });
        gsap.from('.lift', { y: 24, delay: 0.3, duration: 0.6, ease: 'expo.out' });
        gsap.from('.rise', {
          y: 24,
          opacity: 0,
          delay: 1.2,
          stagger: 0.08,
          duration: 0.6,
          ease: 'expo.out',
        });

        // S2: chat, stamp, shatter, timetable.
        const story = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: '.chaos',
            start: 'top top',
            end: '+=200%',
            pin: true,
            scrub: 0.4,
          },
        });
        all('.bubble').forEach((el, i) => {
          story.from(
            el,
            { y: 260 * amp, opacity: 0, rotation: i % 2 ? 7 : -7, duration: 6 },
            i * 4,
          );
          story.to(el, { rotation: i % 2 ? -3 : 3, x: i % 2 ? -8 : 8, duration: 4 }, i * 4 + 6);
          story.to(el, { scale: 0.3, opacity: 0, duration: 7 }, 40 + i);
        });
        story.fromTo(
          '.stamp',
          { scale: 1.4, opacity: 0 },
          { scale: 1, opacity: 1, duration: 4, ease: 'back.out(3)' },
          31,
        );
        story.to('.stamp', { opacity: 0, scale: 0.8, duration: 4 }, 42);
        all('.bit').forEach((el, i) => {
          const a = i * 2.4;
          story.fromTo(
            el,
            {
              x: Math.cos(a) * 190 * amp,
              y: Math.sin(a) * 170 * amp,
              rotation: i * 47,
              scale: 0.35,
              opacity: 0,
            },
            { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1, duration: 22, ease: 'power3.inOut' },
            43 + (i % 6),
          );
          story.fromTo(
            el.firstElementChild,
            { opacity: 1 },
            { opacity: 0, duration: 10 },
            58 + (i % 6),
          );
        });
        all('.was span').forEach((el, i) =>
          story.to(el, { opacity: 0, y: -20, duration: 5 }, 66 + i * 3),
        );
        all('.now span').forEach((el, i) =>
          story.from(el, { opacity: 0, y: 20, duration: 5 }, 70 + i * 3),
        );
        story.to({}, { duration: 8 }, 92);

        // Photos: one picture opens to fill the screen while the others fly past it.
        const open = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: '.real',
            start: 'top top',
            end: '+=130%',
            pin: true,
            scrub: 0.4,
          },
        });
        const paths = [
          [0, 0],
          [-95, -60],
          [95, -50],
          [-90, 65],
          [95, 60],
        ] as const;
        all('.shot').forEach((el, i) => {
          const [x, y] = paths[i]!;
          if (i === 0) {
            open.fromTo(
              el,
              { scale: 0.3, borderRadius: 90 },
              { scale: 1, borderRadius: 0, duration: 7, ease: 'power2.inOut' },
              1,
            );
          } else {
            open.fromTo(
              el,
              { scale: 0.5, opacity: 1 },
              {
                scale: 1.25,
                x: () => (innerWidth * x) / 100,
                y: () => (innerHeight * y) / 100,
                duration: 6,
                ease: 'power1.in',
              },
              1,
            );
          }
        });
        all('.real-title span').forEach((el, i) =>
          open.from(el, { y: 90 * amp, opacity: 0, duration: 2, ease: 'power3.out' }, 7 + i),
        );
        open.to({}, { duration: 2 });

        // S3: sideways on wide screens, a plain stack on phones.
        if (wide) {
          const track = host.querySelector<HTMLElement>('.track')!;
          gsap.to(track, {
            x: () => -(track.scrollWidth - track.parentElement!.clientWidth),
            ease: 'none',
            scrollTrigger: {
              trigger: '.how',
              start: 'top top',
              end: () => `+=${track.scrollWidth - 300}`,
              pin: true,
              scrub: 0.4,
              invalidateOnRefresh: true,
            },
          });
        }

        // S4: fifty dots, one slot.
        const arena = host.querySelector<HTMLElement>('.arena')!;
        const race = gsap.timeline({ scrollTrigger: { trigger: arena, start: 'top 65%' } });
        race.from(
          '.tick',
          { textContent: 0, snap: { textContent: 1 }, duration: duration.cinematic, ease: 'none' },
          0,
        );
        all('.dot').forEach((el) => {
          const size = arena.clientWidth / 100;
          const x = (50 - Number(el.dataset.x)) * size;
          const y = (50 - Number(el.dataset.y)) * size;
          const late = Math.random() * 0.25;
          race.from(el, { x: -x * 0.9, y: -y * 0.9, opacity: 0, duration: 0.3 }, late);
          race.to(el, { x: x * 0.78, y: y * 0.78, duration: 0.5, ease: 'power3.in' }, 0.5 + late);
          race.to(el, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1, 0.6)' }, 1 + late);
        });
        race.from('.hitpink', { opacity: 0, duration: 0.2, stagger: 0.004 }, 1.05);
        race.from('.winner', { scale: 0, duration: 0.5, ease: 'back.out(2.5)' }, 1);
        race.from(
          '.verdict span',
          { y: 24, opacity: 0, stagger: 0.12, duration: 0.5, ease: 'expo.out' },
          1.3,
        );

        // S5: the ring runs out and the slot moves on.
        const pass = gsap.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: { trigger: '.noshow', start: 'top 60%', end: 'bottom 75%', scrub: 0.4 },
        });
        pass.fromTo('.ring', { strokeDashoffset: 0 }, { strokeDashoffset: 283, duration: 4 }, 0);
        pass.from('.drained', { scaleY: 0, duration: 2 }, 4);
        pass.from(
          '.slot',
          {
            x: () => -host.querySelector<HTMLElement>('.queue')!.clientWidth * 0.5,
            duration: 3,
            ease: 'power2.inOut',
          },
          6,
        );
        pass.from(
          '.offer',
          { scale: 0.6, y: 30, opacity: 0, duration: 1.5, ease: 'back.out(2)' },
          9,
        );

        // S6 and S7.
        gsap.from('.desk', {
          clipPath: 'inset(0 100% 0 0 round 20px)',
          duration: duration.cinematic,
          ease: 'expo.out',
          scrollTrigger: { trigger: '.desk', start: 'top 78%' },
        });
        gsap.fromTo(
          '.desk',
          { y: 60 * amp },
          {
            y: -60 * amp,
            ease: 'none',
            scrollTrigger: {
              trigger: '.staff',
              start: 'top bottom',
              end: 'bottom top',
              scrub: true,
            },
          },
        );
        gsap.from('.fill', {
          clipPath: 'inset(0 100% 0 0)',
          ease: 'none',
          scrollTrigger: { trigger: '.final', start: 'top 70%', end: 'bottom bottom', scrub: true },
        });
        all('.wipe').forEach((el) =>
          gsap.fromTo(
            el,
            { clipPath: 'inset(100% 0 0 0)' },
            {
              clipPath: 'inset(0% 0 0 0)',
              duration: 0.9,
              ease: 'expo.out',
              scrollTrigger: { trigger: el, start: 'top 92%' },
            },
          ),
        );
        const live = new IntersectionObserver(
          (entries) =>
            entries.forEach((e) => e.target.classList.toggle('centred', e.isIntersecting)),
          { rootMargin: '-25% -25%' },
        );
        all('.step').forEach((el) => live.observe(el));
        return () => {
          live.disconnect();
          gsap.ticker.remove(raf);
          lenis.destroy();
          split.revert();
          host.classList.remove('cinema');
        };
      },
    );
    return () => media.revert();
  }, []);

  // The list changes the page height once it loads.
  useEffect(() => {
    if (!ready) return;
    const context = gsap.context(() => {
      if (!still()) {
        gsap.utils.toArray<HTMLElement>('.live').forEach((card, i) => {
          gsap.from(card, {
            y: 80,
            rotation: i % 2 ? 3 : -3,
            opacity: 0,
            duration: duration.reveal,
            ease: 'expo.out',
            delay: (i % 3) * 0.08,
            scrollTrigger: { trigger: card.parentElement, start: 'top 90%' },
          });
          gsap.fromTo(
            card.querySelector('.drag-photo'),
            { yPercent: -8 },
            {
              yPercent: 8,
              ease: 'none',
              scrollTrigger: {
                trigger: card.parentElement,
                start: 'top bottom',
                end: 'bottom top',
                scrub: true,
              },
            },
          );
        });
      }
    }, root);
    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    return () => context.revert();
  }, [ready]);

  return (
    <div ref={root} className="overflow-x-clip bg-void text-white">
      <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-4 md:px-10">
        <span className="display text-2xl">Slotwise</span>
        <div className="flex items-center gap-5">
          <Link to="/about" className="flex min-h-11 items-center font-semibold">
            About
          </Link>
          <Link
            to="/login"
            className="flex min-h-11 items-center rounded-full border border-white/30 px-5 font-semibold"
          >
            Sign in
          </Link>
        </div>
      </header>
      <main>
        <section className="relative flex h-svh min-h-[640px] flex-col overflow-hidden px-5 pt-24 pb-8 md:px-10 md:pt-28">
          <div
            aria-hidden
            className="absolute -right-40 bottom-0 size-[70vmax] rounded-full opacity-30"
            style={{ background: 'radial-gradient(closest-side, #6c2bff, transparent)' }}
          />
          <div aria-hidden className="horizon absolute inset-x-0 top-[62%] h-px bg-volt" />
          <div className="absolute inset-x-0 bottom-0 h-[56%] md:left-[30%] md:h-[74%]">
            <Hero3D />
          </div>
          <div className="relative flex flex-1 flex-col md:justify-between">
            <h1 className="text-[clamp(44px,8.6vw,112px)]">
              <span className="block">Book the court.</span>{' '}
              <span className="block">
                Not the{' '}
                <span className="argue">
                  argument.
                  <i aria-hidden />
                </span>
              </span>
            </h1>
            <div className="mt-6 max-w-sm">
              <p className="lift mb-5 text-base md:text-xl">
                Courts, lab benches and seminar rooms. One live timetable for the whole campus.
              </p>
              <div className="flex flex-wrap gap-3">
                <div className="rise">
                  <Magnetic to="/app">See what&apos;s free</Magnetic>
                </div>
                <a
                  href="#how"
                  className="btn rise relative inline-flex min-h-16 items-center overflow-hidden rounded-full border border-white/40 bg-void px-6 font-semibold"
                >
                  <span>
                    <Rolling>How it works</Rolling>
                  </span>
                </a>
              </div>
            </div>
          </div>
          <div aria-hidden className="absolute right-6 bottom-6 h-16 w-0.5 bg-white/20">
            <div className="cue h-full bg-volt" />
          </div>
        </section>

        <section className="chaos flex min-h-svh items-center bg-void px-5 py-16 md:px-10">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 md:grid-cols-2">
            <div className="swap relative text-4xl md:text-7xl">
              <h2 className="was">
                {['The', 'group', 'chat'].map((w) => (
                  <span key={w} className="inline-block pr-[0.22em]">
                    {w}
                  </span>
                ))}
              </h2>
              <h2 className="now text-volt">
                {['One', 'source', 'of', 'truth'].map((w) => (
                  <span key={w} className="inline-block pr-[0.22em]">
                    {w}
                  </span>
                ))}
              </h2>
            </div>
            <div className="stage relative mx-auto w-full max-w-md">
              <ul
                aria-label="A group chat with clashing claims"
                className="thread flex flex-col gap-3"
              >
                {chat.map(([text, mine]) => (
                  <li
                    key={text}
                    className={`bubble rounded-[20px] px-5 py-3 text-base font-semibold ${mine ? 'self-end rounded-br-sm bg-[#4a4556]' : 'self-start rounded-bl-sm bg-[#2c2638]'}`}
                  >
                    {text}
                  </li>
                ))}
              </ul>
              <p className="stamp display absolute top-1/3 left-1/2 w-max -translate-x-1/2 -rotate-12 rounded-lg border-4 border-coral bg-void px-4 py-2 text-2xl text-coral uppercase md:text-4xl">
                Double booked
              </p>
              <div aria-hidden className="board mt-6 grid grid-cols-6 gap-2">
                {cells.map((c, i) => (
                  <span
                    key={i}
                    className={`bit relative aspect-square overflow-hidden rounded-xl ${cellLooks[c]}`}
                  >
                    <i className="absolute inset-0 bg-[#4a4556] opacity-0" />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="real relative flex min-h-svh flex-col items-center justify-center gap-8 overflow-hidden bg-void px-5 py-18">
          <div aria-hidden className="collage">
            {[photos.badminton1, photos.printer, photos.tennis, photos.room, photos.squash].map(
              (src, i) => (
                <img
                  key={src}
                  src={src}
                  alt=""
                  loading="lazy"
                  width={1100}
                  height={825}
                  className={`shot shot-${i}`}
                />
              ),
            )}
          </div>
          <h2 className="real-title relative text-center text-4xl md:text-9xl">
            <span className="block">Real places.</span>{' '}
            <span className="block text-volt">Real time.</span>
          </h2>
        </section>

        <section
          id="how"
          className="how relative flex min-h-svh flex-col justify-center overflow-hidden bg-paper py-18 text-ink"
        >
          <h2 className="mb-8 px-5 text-4xl md:px-10 md:text-7xl">How it works</h2>
          <div className="px-5 md:px-10">
            <ol className="track flex flex-col gap-5 md:w-max md:flex-row">
              {steps.map(({ title, text, Icon, tone }, i) => (
                <li
                  key={title}
                  onPointerMove={tiltCard}
                  onPointerLeave={untilt}
                  className={`step flex min-h-72 flex-col justify-between rounded-[28px] p-7 transition-transform duration-200 active:scale-[0.96] md:h-[52svh] md:w-[46vw] md:p-10 ${tone}`}
                >
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-7xl leading-none font-medium md:text-9xl">
                      {i + 1}
                    </span>
                    <Icon aria-hidden weight="duotone" className="art size-24 md:size-40" />
                  </div>
                  <div>
                    <h3 className="mb-2 text-2xl md:text-4xl">{title}</h3>
                    <p className="text-base md:text-xl">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <Block tone="void">
          <div className="grid items-center gap-10 md:grid-cols-2">
            <div>
              <p className="mb-6 font-mono text-xl text-volt">
                <span className="tick">50</span> requests, same slot, same second
              </p>
              <h2 className="verdict text-4xl md:text-7xl">
                <span className="block text-volt">1 winner.</span>{' '}
                <span className="block">49 polite errors.</span>{' '}
                <span className="block">Zero arguments.</span>
              </h2>
              <p className="mt-6 text-xl">One slot, one owner.</p>
            </div>
            <div aria-hidden className="arena relative mx-auto aspect-square w-full max-w-lg">
              {dots.map((d, i) => (
                <span
                  key={i}
                  data-x={d.x}
                  data-y={d.y}
                  className="dot absolute size-3 rounded-full bg-haze"
                  style={{ left: `${d.x}%`, top: `${d.y}%` }}
                >
                  <i className="hitpink absolute inset-0 rounded-full bg-pulse" />
                </span>
              ))}
              <div className="absolute inset-[36%] grid place-items-center rounded-[28px] hatch">
                <span className="winner absolute inset-0 grid place-items-center rounded-[28px] bg-volt text-void">
                  <CheckFat weight="fill" className="size-1/2" />
                </span>
              </div>
            </div>
          </div>
        </Block>

        <Block tone="sun" className="noshow">
          <h2 className="max-w-3xl text-4xl md:text-7xl">No show? The next person plays.</h2>
          <p className="mt-5 max-w-lg text-xl">
            Fifteen minutes without a check in and the slot goes to the waitlist.
          </p>
          <div aria-hidden className="queue relative mt-14 grid grid-cols-2 items-end">
            {['AK', 'RS'].map((who, i) => (
              <div key={who} className="flex flex-col items-center gap-4">
                <div className="h-28 md:h-36">
                  {i === 1 && (
                    <div className="slot relative size-28 overflow-hidden rounded-[28px] hatch md:size-36">
                      <span className="drained absolute inset-0 origin-bottom bg-volt" />
                      <svg viewBox="0 0 100 100" className="absolute inset-3 -rotate-90">
                        <circle
                          cx="50"
                          cy="50"
                          r="45"
                          fill="none"
                          strokeWidth="7"
                          strokeDasharray="283"
                          strokeDashoffset="283"
                          className="ring stroke-electric"
                        />
                      </svg>
                      <Timer weight="bold" className="absolute inset-0 m-auto size-10" />
                    </div>
                  )}
                </div>
                <span
                  className={`grid size-16 place-items-center rounded-full font-mono text-xl font-medium ${i ? 'bg-electric text-white' : 'bg-void text-white'}`}
                >
                  {who}
                </span>
              </div>
            ))}
          </div>
          <p className="offer mx-auto mt-8 w-max rounded-full bg-void px-6 py-3 font-mono text-white md:mr-[14%]">
            Offer: 10 min to accept
          </p>
        </Block>

        <Block tone="paper">
          <h2 className="mb-8 text-4xl md:text-7xl">Live right now</h2>
          {resources.isPending && <Skeleton className="h-32" />}
          {resources.isError && !resources.data && (
            <p>
              The list did not load. <Button onClick={() => void resources.refetch()}>Retry</Button>
            </p>
          )}
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((r, i) => {
              const { tone } = kinds[r.type];
              const Icon = iconFor(r);
              return (
                <li key={r.id}>
                  <Link
                    to={`/r/${r.id}`}
                    className="live group relative block h-80 overflow-hidden rounded-[28px] transition-transform duration-200 active:scale-[0.96]"
                  >
                    <img
                      src={photoFor(r.name, r.type)}
                      alt=""
                      loading="lazy"
                      width={1100}
                      height={825}
                      className="drag-photo absolute inset-x-0 -top-[12%] h-[124%] w-full object-cover"
                    />
                    <span
                      className={`absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-card p-4 transition-transform duration-200 group-hover:-translate-y-2 ${tone}`}
                    >
                      <Icon aria-hidden weight="bold" className="size-8 shrink-0" />
                      <span>
                        <span className="display block text-xl">{r.name}</span>
                        <span className="font-mono text-sm">
                          {days[i]?.free
                            ? `${days[i].free.length} free ${days[i].day}`
                            : 'Checking'}
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Block>

        <Block tone="void" className="staff">
          <div className="grid items-center gap-10 md:grid-cols-[2fr_3fr]">
            <div>
              <h2 className="text-4xl md:text-7xl">The desk runs itself.</h2>
              <p className="mt-5 text-xl">
                Walk-ins, manual check in, new codes, blocked hours. Every override is logged with a
                reason.
              </p>
            </div>
            <div aria-hidden className="desk rounded-card bg-night p-5 md:p-8">
              {['Court 1', 'Court 2', 'Tennis', '3D print', 'Room 101'].map((name, row) => (
                <div
                  key={name}
                  className="flex items-center gap-3 border-t border-white/10 py-3 first:border-0"
                >
                  <span className="w-18 shrink-0 font-mono text-xs">{name}</span>
                  <div className="grid flex-1 grid-cols-8 gap-1.5">
                    {Array.from({ length: 8 }, (_, i) => (
                      <span
                        key={i}
                        className={`h-9 rounded-lg ${['bg-white/10', 'bg-volt', 'bg-white/10', 'bg-aqua', 'bg-pulse', 'bg-white/10', 'bg-volt'][(i * 3 + row * 2) % 7]}`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Block>

        <Block tone="aqua">
          <div className="grid items-start gap-10 md:grid-cols-[3fr_2fr]">
            <div>
              <h2 className="text-4xl md:text-7xl">Built for the messy days.</h2>
              <p className="mt-5 max-w-xl text-xl">
                Anyone can book a free court. We spent our time on the rest: no-shows, rain, paper
                registers, shared codes and people who never open the app.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link to="/edge-cases" className={buttonClass('dark')}>
                  What could go wrong?
                </Link>
                <Link
                  to="/about"
                  className="inline-flex min-h-12 items-center rounded-full border-2 border-void px-6 font-semibold"
                >
                  About Slotwise
                </Link>
              </div>
            </div>
            <ul className="space-y-3">
              {messy.map(([title, id]) => (
                <li key={id}>
                  <Link
                    to={`/edge-cases#${id}`}
                    className="flex min-h-14 items-center justify-between gap-4 rounded-card bg-void px-5 py-3 font-semibold text-white"
                  >
                    {title}
                    <ArrowRight aria-hidden weight="bold" className="shrink-0 text-volt" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Block>

        <Block tone="paper">
          <h2 className="mb-5 text-4xl md:text-7xl">What people at other colleges say</h2>
          <Quotes />
        </Block>

        <Block tone="electric" className="final text-center">
          <div className="relative text-[clamp(44px,11vw,160px)]">
            <p aria-hidden className="outline-text display">
              Your slot is waiting.
            </p>
            <h2 className="fill absolute inset-0 text-volt">Your slot is waiting.</h2>
          </div>
          <div className="mt-12">
            <Magnetic to="/app">See what&apos;s free</Magnetic>
          </div>
          <footer className="mt-20 flex flex-wrap justify-between gap-3 border-t border-white/30 pt-6 text-left text-sm">
            <p>Team Perfectionists: Adhitya Sreenivas S and Alshadh S</p>
            <p>Dev Duel, Elan and nVision 2027</p>
            <p className="flex gap-5 font-semibold underline">
              <Link to="/about">About</Link>
              <Link to="/edge-cases">Edge cases</Link>
              <Link to="/login">Sign in</Link>
            </p>
          </footer>
        </Block>
      </main>
    </div>
  );
}
