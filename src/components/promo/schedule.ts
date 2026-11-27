/**
 * Simulated campaign calendar for 優惠活動 (prototype only).
 * The catalogue's period strings are written against a fixed demo week (11/26 is a Wednesday),
 * so the calendar runs on that demo date with the real time of day — weekday labels and
 * countdowns always agree with the copy. Nothing here is official Watsons policy.
 */
import type { Campaign } from '@/data/types';

/** Demo "today" — 11/26（三）. */
const DEMO = { y: 2025, m: 10, d: 26 };

export const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];

export function demoNow() {
  const real = new Date();
  return new Date(DEMO.y, DEMO.m, DEMO.d, real.getHours(), real.getMinutes(), real.getSeconds());
}

export const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const sameDay = (a: Date, b: Date) => dayStart(a).getTime() === dayStart(b).getTime();
/** "12/1（一）" */
export const md = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
export const mdw = (d: Date) => `${md(d)}（${WEEKDAY[d.getDay()]}）`;

type Window = { start?: [number, number]; end?: [number, number]; monthDays?: number[] };

/** Simulated running windows (month is 1-based). */
const WINDOWS: Record<string, Window> = {
  'moisture-week': { start: [11, 20], end: [12, 10] },
  bogo: { start: [11, 26], end: [12, 2] },
  express: { end: [12, 31] },
  'chongi-day': { monthDays: [1, 15] },
  'new-in': { start: [11, 1], end: [11, 30] },
  'online-only': {},
  gift: { start: [11, 26], end: [12, 15] },
};

const toDate = ([m, d]: [number, number], endOfDay = false) =>
  endOfDay ? new Date(DEMO.y, m - 1, d, 23, 59, 59) : new Date(DEMO.y, m - 1, d);

export function isRunning(c: Campaign, day: Date) {
  const w = WINDOWS[c.id] ?? {};
  if (w.monthDays) return w.monthDays.includes(day.getDate());
  const t = dayStart(day).getTime();
  if (w.start && t < toDate(w.start).getTime()) return false;
  if (w.end && t > toDate(w.end).getTime()) return false;
  return true;
}

/** End of the current run (null when open-ended). */
export function endsAt(c: Campaign, now: Date): Date | null {
  const w = WINDOWS[c.id] ?? {};
  if (w.monthDays) return isRunning(c, now) ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59) : null;
  return w.end ? toDate(w.end, true) : null;
}

export function nextRun(c: Campaign, from: Date, horizon = 40): Date | null {
  for (let i = 0; i <= horizon; i++) {
    const d = addDays(from, i);
    if (isRunning(c, d)) return d;
  }
  return null;
}

export type CampaignStatus = { live: boolean; label: string; urgent: boolean; daysLeft: number | null };

export function statusOf(c: Campaign, now = demoNow()): CampaignStatus {
  if (!isRunning(c, now)) {
    const n = nextRun(c, now);
    return { live: false, label: n ? `${mdw(n)}開跑` : '敬請期待', urgent: false, daysLeft: null };
  }
  const end = endsAt(c, now);
  if (!end) return { live: true, label: '進行中', urgent: false, daysLeft: null };
  const days = Math.floor((dayStart(end).getTime() - dayStart(now).getTime()) / 86400000);
  if (days <= 0) return { live: true, label: '今天最後一天', urgent: true, daysLeft: 0 };
  if (days <= 7) return { live: true, label: `剩 ${days} 天`, urgent: true, daysLeft: days };
  return { live: true, label: `至 ${md(end)}`, urgent: false, daysLeft: days };
}

// ——— Mechanics & filters ————————————————————————————————————————————
export type Mechanic = 'second50' | 'bogo' | 'code' | 'points' | 'new' | 'online' | 'gift';

const MECHANIC: Record<string, Mechanic> = {
  'moisture-week': 'second50',
  bogo: 'bogo',
  express: 'code',
  'chongi-day': 'points',
  'new-in': 'new',
  'online-only': 'online',
  gift: 'gift',
};

export const mechanicOf = (c: Campaign): Mechanic => MECHANIC[c.id] ?? (c.code ? 'code' : 'online');

export type FilterId = 'all' | 'discount' | 'bogo' | 'member' | 'new' | 'online';

export const FILTERS: { id: FilterId; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'discount', label: '折扣' },
  { id: 'bogo', label: '買1送1' },
  { id: 'member', label: '會員' },
  { id: 'new', label: '新品' },
  { id: 'online', label: '網路限定' },
];

const FILTER_OF: Record<Mechanic, FilterId> = {
  second50: 'discount',
  code: 'discount',
  gift: 'discount',
  bogo: 'bogo',
  points: 'member',
  new: 'new',
  online: 'online',
};

export const matchesFilter = (c: Campaign, f: FilterId) => f === 'all' || FILTER_OF[mechanicOf(c)] === f;

/** Spend threshold printed in a headline like 「滿$1,500 送好禮」. */
export function thresholdOf(c: Campaign) {
  const m = c.headline.match(/\$([\d,]+)/);
  return m ? Number(m[1].replace(/,/g, '')) : 0;
}

