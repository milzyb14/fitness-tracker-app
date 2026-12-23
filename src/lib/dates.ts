// Calendar days are plain 'YYYY-MM-DD' strings in LOCAL time. A full timestamp would
// shift to the wrong day near midnight once it is converted to UTC.
export type Day = string

export function toDay(d: Date): Day {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromDay(day: Day): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(day: Day, n: number): Day {
  const d = fromDay(day)
  d.setDate(d.getDate() + n)
  return toDay(d)
}

/** Whole days from a to b. Rounding absorbs the 23 and 25 hour daylight-saving days. */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000)
}

/** 0 = Monday ... 6 = Sunday */
export function weekdayOf(day: Day): number {
  return (fromDay(day).getDay() + 6) % 7
}

export function formatDay(day: Day, style: 'long' | 'short' = 'long'): string {
  return fromDay(day).toLocaleDateString('en-US', {
    weekday: style === 'long' ? 'long' : 'short',
    month: 'short',
    day: 'numeric',
  })
}
