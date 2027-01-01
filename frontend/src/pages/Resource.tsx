import { ArrowLeft } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAvailability, useResource } from '../api/hooks';
import type { Slot } from '../api/schemas';
import BookingSheet from '../components/BookingSheet';
import Info from '../components/Info';
import SlotGrid from '../components/SlotGrid';
import { Button, Empty, Problem, Skeleton, useMedia } from '../components/ui';
import { iconFor, kinds } from '../lib/kinds';
import { photoFor } from '../lib/photos';
import { campusInstant, dateKey, dayLabel, dayOver } from '../lib/time';
import { duration, outExpo, spring } from '../styles/motion';

export default function ResourcePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const resource = useResource(id);
  const days = Array.from({ length: 7 }, (_, i) => dateKey(Date.now(), i));
  const [chosen, setDay] = useState<[number, number] | null>(null);
  const today = useAvailability(id, days[0]!);
  // Late in the evening today has nothing left, so open on tomorrow until the person picks a day.
  const [index, direction] = chosen ?? [today.data && dayOver(today.data.slots) ? 1 : 0, 0];
  const [picked, setPicked] = useState<Slot | null>(null);
  const [lost, setLost] = useState<string | null>(null);
  const touch = useMedia('(pointer: coarse)');
  const dragged = useRef(false);
  const day = days[index]!;
  const availability = useAvailability(id, day);

  const go = (next: number) => {
    if (next >= 0 && next < days.length) setDay([next, Math.sign(next - index)]);
  };

  if (resource.isError)
    return (
      <Empty text="We could not load this.">
        <Problem error={resource.error} />
        <Button onClick={() => void resource.refetch()}>Retry</Button>
      </Empty>
    );

  const slots = availability.data?.slots ?? [];
  const Icon = resource.data && iconFor(resource.data);

  return (
    <>
      <Link
        to="/app"
        className="mb-3 inline-flex min-h-11 items-center gap-2 font-semibold text-electric"
      >
        <ArrowLeft weight="bold" aria-hidden /> Back to all
      </Link>
      {resource.data && Icon ? (
        <div
          className={`relative mb-6 grid overflow-hidden rounded-[28px] md:grid-cols-[3fr_2fr] ${kinds[resource.data.type].tone}`}
        >
          <div className="flex flex-col justify-end p-6 max-md:order-2 md:min-h-72 md:p-9">
            <Icon aria-hidden weight="bold" size={36} className="mb-3" />
            <h1 className="text-4xl md:text-7xl">{resource.data.name}</h1>
            <p className="mt-2 font-semibold">{resource.data.location}</p>
          </div>
          <div className="photo-cut relative h-44 overflow-hidden md:h-full">
            <img
              src={photoFor(resource.data.name, resource.data.type)}
              alt=""
              width={1100}
              height={825}
              className="ken absolute inset-0 size-full object-cover"
            />
          </div>
        </div>
      ) : (
        <Skeleton className="mb-6 h-40 md:h-56" />
      )}
      <p className="flex items-center font-semibold">
        Pick a day and a time
        <Info label="the timetable" more="who-booked">
          Green is free. Striped is booked: tap it to join the waitlist. Grey with a lock is closed
          by the office. We never show who booked. All times are campus time.
        </Info>
      </p>
      <div
        role="group"
        aria-label="Day"
        className="sticky top-0 z-20 -mx-5 mb-8 flex snap-x gap-2 overflow-x-auto bg-paper px-5 py-3 md:static md:mx-0 md:px-1"
      >
        {days.map((value, i) => {
          const [weekday, date] = dayLabel(campusInstant(value, '12:00')).split(', ');
          return (
            <button
              key={value}
              type="button"
              aria-pressed={i === index}
              onClick={() => go(i)}
              className={`relative min-h-14 min-w-20 flex-1 snap-center rounded-full ${i === index ? 'text-white' : 'bg-haze'}`}
            >
              {i === index && (
                <motion.span
                  layoutId="day"
                  transition={spring}
                  className="absolute inset-0 rounded-full bg-electric"
                />
              )}
              <span className="relative block leading-tight font-semibold">
                {i === 0 ? 'Today' : weekday}
              </span>
              <span className="relative block font-mono text-xs">{date}</span>
            </button>
          );
        })}
      </div>
      <motion.div
        key={day}
        initial={{ opacity: 0, x: direction * 24 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: duration.ui, ease: outExpo }}
        drag={touch ? 'x' : false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.35}
        onDragStart={() => (dragged.current = true)}
        onDragEnd={(_, { offset, velocity }) => {
          const throwX = offset.x + velocity.x * 0.15;
          if (Math.abs(throwX) > 90) go(index + (throwX < 0 ? 1 : -1));
          setTimeout(() => (dragged.current = false), 50);
        }}
        onClickCapture={(e) => dragged.current && e.stopPropagation()}
      >
        {availability.data ? (
          <SlotGrid
            slots={slots}
            lost={lost}
            picked={picked?.start}
            onPick={(s) => (s.status === 'mine' ? navigate('/me') : setPicked(s))}
          />
        ) : availability.isError ? (
          <Empty text="Times did not load.">
            <Button onClick={() => void availability.refetch()}>Retry</Button>
          </Empty>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
        )}
      </motion.div>
      {picked && resource.data && (
        <BookingSheet
          key={picked.start}
          resource={resource.data}
          slot={picked}
          others={slots
            .filter((s) => s.status === 'free' && s.start !== picked.start)
            .sort((a, b) => Number(a.start < picked.start) - Number(b.start < picked.start))
            .slice(0, 3)}
          onPick={setPicked}
          onLost={setLost}
          onClose={() => setPicked(null)}
        />
      )}
    </>
  );
}
