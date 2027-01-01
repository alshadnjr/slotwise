const IST_MS = 330 * 60_000;
const DAY_MS = 86_400_000;
const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', ...options });
const clock = fmt({ hour: 'numeric', minute: '2-digit', hour12: true });
const day = fmt({ weekday: 'short', day: 'numeric', month: 'short' });

/** "6:00 PM" in campus time. */
export const time = (iso: string | number | Date) =>
  clock.format(new Date(iso)).replace(/\s/g, ' ');
export const dayLabel = (iso: string | number | Date) => day.format(new Date(iso));
/** YYYY-MM-DD in campus time, optionally some days ahead. */
export const dateKey = (at: number = Date.now(), plusDays = 0) =>
  new Date(at + IST_MS + plusDays * DAY_MS).toISOString().slice(0, 10);
/** No slot is left to start, so late in the evening the next day is the useful one. */
export const dayOver = (slots: { start: string }[], now = Date.now()) =>
  slots.every((x) => Date.parse(x.start) <= now);
export const campusInstant = (date: string, clockTime: string) =>
  new Date(`${date}T${clockTime}:00+05:30`);
export const countdown = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor(s / 60) % 60).padStart(2, '0');
  return `${h ? `${h}:` : ''}${mm}:${String(s % 60).padStart(2, '0')}`;
};
