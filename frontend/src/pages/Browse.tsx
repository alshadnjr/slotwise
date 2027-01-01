import { ArrowUpRight } from '@phosphor-icons/react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useFreeSlots, useResources } from '../api/hooks';
import type { Resource } from '../api/schemas';
import { Button, Empty, Pills, Problem, Skeleton, Title } from '../components/ui';
import { iconFor, kinds } from '../lib/kinds';
import { photoFor } from '../lib/photos';
import { time } from '../lib/time';
import { duration, outExpo } from '../styles/motion';

const filters = (Object.keys(kinds) as Resource['type'][]).map((k) => [k, kinds[k].label] as const);
let entered = false; // Cards stagger in on the first visit only.

/** True once something has been loading for longer than a normal request takes. */
function useSlow(loading: boolean) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) return;
    const id = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(id);
  }, [loading]);
  return loading && slow;
}

export default function Browse() {
  const [kind, setKind] = useState<Resource['type']>('court');
  const resources = useResources();
  const list = (resources.data ?? []).filter((r) => r.type === kind && r.isActive);
  const days = useFreeSlots(list.map((r) => r.id));
  const waking = useSlow(resources.isPending);
  const first = !entered;
  if (resources.data) entered = true;

  return (
    <>
      <Title>Pick your spot.</Title>
      <div className="mb-6">
        <Pills label="Type" id="chip" value={kind} options={filters} onChange={setKind} />
      </div>
      {waking && (
        <p role="status" className="mb-6 rounded-card bg-sun p-5 font-semibold text-void">
          Our free server was asleep and is waking up. This can take about a minute, only for the
          first visitor.
        </p>
      )}
      {resources.isError && !resources.data && (
        <Empty text="The list did not load.">
          <Problem error={resources.error} />
          <Button onClick={() => void resources.refetch()}>Retry</Button>
        </Empty>
      )}
      {resources.data && !list.length && (
        <Empty text="Nothing of this type yet.">
          <Button onClick={() => setKind('court')}>Show sports</Button>
        </Empty>
      )}
      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {resources.isPending &&
          [0, 1, 2].map((i) => (
            <li key={i}>
              <Skeleton className="h-80" />
            </li>
          ))}
        {list.map((r, i) => {
          const { free, day } = days[i] ?? {};
          const Icon = iconFor(r);
          return (
            <motion.li
              key={r.id}
              initial={first ? { opacity: 0, y: 24 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: duration.sheet, ease: outExpo, delay: i * 0.04 }}
            >
              <Link
                to={`/r/${r.id}`}
                className="group block overflow-hidden rounded-card bg-card shadow-float transition-transform duration-200 hover:-translate-y-1 active:scale-[0.96]"
              >
                <div className={`relative h-44 overflow-hidden sm:h-56 ${kinds[r.type].tone}`}>
                  <motion.img
                    src={photoFor(r.name, r.type)}
                    alt=""
                    width={1100}
                    height={825}
                    initial={first ? { scale: 1.25, opacity: 0 } : false}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: duration.sheet, ease: outExpo, delay: i * 0.04 }}
                    className="photo size-full object-cover"
                  />
                  <span
                    className={`absolute bottom-4 left-4 grid size-14 place-items-center rounded-full transition-transform duration-200 group-hover:rotate-8 group-hover:scale-110 ${kinds[r.type].tone}`}
                  >
                    <Icon aria-hidden weight="bold" size={28} />
                  </span>
                  <span className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full bg-void text-white">
                    <ArrowUpRight size={20} weight="bold" aria-hidden />
                  </span>
                </div>
                <div className="p-5">
                  <h2 className="text-2xl">{r.name}</h2>
                  <p className="mt-1 text-sm text-muted">{r.location}</p>
                  {free ? (
                    <p className="mt-4 flex items-baseline justify-between gap-2 font-mono text-sm">
                      <span className="text-base font-medium">
                        {free.length > 0 && <i aria-hidden className="live-dot mr-2 text-pulse" />}
                        {free.length} free {day}
                      </span>
                      <span>{free[0] ? `next ${time(free[0].start)}` : 'try another day'}</span>
                    </p>
                  ) : (
                    <Skeleton className="mt-4 h-6" />
                  )}
                </div>
              </Link>
            </motion.li>
          );
        })}
      </ul>
    </>
  );
}
