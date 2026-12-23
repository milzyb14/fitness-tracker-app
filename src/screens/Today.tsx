import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Sheet } from '../components/Sheet'
import { rescheduleSlot, resetSlot, startWorkout } from '../db/actions'
import { db, type ProgramData } from '../db/db'
import { addDays, daysBetween, formatDay, type Day } from '../lib/dates'
import { weekStatus, workoutsOn, type PlannedWorkout } from '../lib/day-view'
import { go, useToday } from '../lib/hooks'
import { getExercise } from '../program/exercises'
import { cardioFor, formatTarget, PROGRAM_WEEKS, slotFor, targetFor, weekLabel } from '../program/schedule'

const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

export function Today() {
  const today = useToday()
  const data = useLiveQuery(async (): Promise<ProgramData> => ({
    settings: (await db.settings.get('me'))!,
    days: await db.programDays.toArray(),
    exercises: await db.programExercises.toArray(),
    sessions: await db.sessions.filter((s) => !s.deleted).toArray(),
  }))
  const [picked, setPicked] = useState<Day | null>(null)
  if (!data) return null

  const start = data.settings.startDate
  const end = addDays(start, PROGRAM_WEEKS * 7 - 1)
  const inRange = today < start ? start : today > end ? end : today
  const shown = picked && picked >= start && picked <= end ? picked : inRange
  const slot = slotFor(start, shown)!
  const week = weekStatus(slot.week, start, data.days, data.sessions)
  const planned = week.filter((d) => d.status !== 'rest')
  const done = planned.filter((d) => d.status === 'done').length
  const { workouts, movedAway, isRest } = workoutsOn(shown, start, data.days, data.sessions)
  const active = data.sessions.find((s) => s.status === 'active')
  const untilStart = daysBetween(today, start)

  return (
    <main>
      <header className="page-head">
        <p className="muted">{weekLabel(slot.week)}</p>
        <h1>{shown === today ? 'Today' : formatDay(shown)}</h1>
        {shown === today
          ? <p className="muted">{formatDay(shown)}</p>
          : today >= start && today <= end && <button className="link" onClick={() => setPicked(null)}>Back to today</button>}
      </header>

      <section className="week" aria-label={`Week ${slot.week}`}>
        <button aria-label="Previous week" disabled={slot.week === 1} onClick={() => setPicked(addDays(shown, -7))}>‹</button>
        {week.map((d) => (
          <button key={d.date} className={`day ${d.status}`} aria-pressed={d.date === shown}
            aria-label={`${formatDay(d.date)}, ${d.day.title}, ${d.status}`} onClick={() => setPicked(d.date)}>
            <span>{LETTERS[d.day.weekday]}</span>
            <b>{Number(d.date.slice(8))}</b>
            <i>{d.status === 'done' ? '✓' : d.status === 'skipped' ? '–' : ''}</i>
          </button>
        ))}
        <button aria-label="Next week" disabled={slot.week === PROGRAM_WEEKS} onClick={() => setPicked(addDays(shown, 7))}>›</button>
      </section>
      <p className="week-count"><b>{done}</b> of {planned.length} workouts done this week</p>

      {active && (
        <a className="resume" href={`#/workout/${active.id}`}><span>In progress</span><b>{active.title}</b><em>Resume</em></a>
      )}
      {untilStart > 0 && (
        <p className="note">Your program starts {formatDay(start)}, {untilStart === 1 ? 'tomorrow' : `in ${untilStart} days`}. You can look ahead now.</p>
      )}
      {today > end && <p className="note">You’ve reached the end of the 14 weeks. Set a new start date in Settings to go again.</p>}

      {workouts.map((w) => (
        <WorkoutCard key={w.session?.id ?? `${w.slot.week}-${w.slot.weekday}`} workout={w} data={data} today={today} hasActive={Boolean(active)} />
      ))}
      {movedAway && (
        <section className="card">
          <h2>{movedAway.day.title}</h2>
          <p className="muted">{movedAway.session!.status === 'planned' ? 'Moved to' : 'Done on'} {formatDay(movedAway.session!.date)}</p>
          {movedAway.session!.status === 'planned' && <button onClick={() => void resetSlot(movedAway.slot)}>Move it back</button>}
        </section>
      )}
      {isRest && (
        <section className="card">
          <h2>Rest day</h2>
          <p>Recovery is part of the plan. If you feel like moving, try an easy walk, foam rolling or stretching.</p>
        </section>
      )}
    </main>
  )
}

function WorkoutCard({ workout, data, today, hasActive }: { workout: PlannedWorkout; data: ProgramData; today: Day; hasActive: boolean }) {
  const { slot, day, session } = workout
  const [moving, setMoving] = useState(false)
  const status = session?.status ?? 'planned'
  const list = data.exercises.filter((e) => e.dayId === day.id).sort((a, b) => a.order - b.order)
  const cardio = cardioFor(day.cardio, slot.week)
  const begin = async () => go(`workout/${await startWorkout(slot, today)}`)

  return (
    <section className="card workout-card">
      <h2>{day.title}</h2>
      {status === 'skipped' && <p className="muted">Skipped. The rest of the week is still yours.</p>}
      <ol>
        {list.map((e) => {
          const ex = getExercise(e.exerciseId)
          const t = targetFor(e, ex, slot.week)
          return <li key={e.id}><span>{ex.name}</span><em>{t.sets} × {formatTarget(t)}</em></li>
        })}
        {cardio && <li><span>{cardio.label}{cardio.optional && ', optional'}</span><em>{cardio.intervals ? `${cardio.intervals} rounds` : `${cardio.minutes} min`}</em></li>}
      </ol>
      {status === 'done' && <a className="button" href={`#/workout/${session!.id}`}>View or edit workout</a>}
      {status === 'skipped' && <button onClick={() => void resetSlot(slot)}>Undo skip</button>}
      {status === 'planned' && (
        <>
          {!hasActive && <button className="primary" onClick={() => void begin()}>Start workout</button>}
          <div className="row">
            <button onClick={() => setMoving(true)}>Move</button>
            <button onClick={() => void rescheduleSlot(slot, session?.date ?? addDays(data.settings.startDate, (slot.week - 1) * 7 + slot.weekday), 'skipped')}>Skip</button>
          </div>
        </>
      )}
      {moving && <MoveSheet workout={workout} data={data} today={today} onClose={() => setMoving(false)} />}
    </section>
  )
}

function MoveSheet({ workout, data, today, onClose }: { workout: PlannedWorkout; data: ProgramData; today: Day; onClose: () => void }) {
  const start = data.settings.startDate
  const first = today > start ? today : start
  const last = addDays(start, PROGRAM_WEEKS * 7 - 1)
  const days = Array.from({ length: 7 }, (_, i) => addDays(first, i)).filter((d) => d <= last)
  const move = async (d: Day) => { await rescheduleSlot(workout.slot, d, 'planned'); onClose() }
  return (
    <Sheet title={`Move ${workout.day.title.toLowerCase()}`} onClose={onClose}>
      <div className="options">
        {days.map((d) => {
          const { workouts } = workoutsOn(d, start, data.days, data.sessions)
          return (
            <button key={d} onClick={() => void move(d)}>
              <span>{d === today ? 'Today' : formatDay(d)}</span>
              <em>{workouts.map((w) => w.day.title).join(' + ') || 'Free'}</em>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
