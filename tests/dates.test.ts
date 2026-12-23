import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, toDay, weekdayOf } from '../src/lib/dates'

describe('dates', () => {
  it('uses the local calendar day, even just before midnight', () => {
    expect(toDay(new Date(2026, 11, 28, 23, 59))).toBe('2026-12-28')
  })
  it('weeks start Monday', () => {
    expect(weekdayOf('2026-12-28')).toBe(0)
    expect(weekdayOf('2027-01-03')).toBe(6)
  })
  it('counts whole days across the March daylight-saving change', () => {
    expect(addDays('2027-03-13', 2)).toBe('2027-03-15')
    expect(daysBetween('2027-03-13', '2027-03-15')).toBe(2)
  })
})
