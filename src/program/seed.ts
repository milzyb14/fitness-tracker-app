import { getExercise } from './exercises'
import type { CardioPlan, ProgramDay, ProgramExercise } from './types'

const WALK: CardioPlan = { kind: 'walk', label: 'Incline walk', minutes: 20, speed: 3, incline: 5 }

const days: [title: string, kind: ProgramDay['kind'], cardio: CardioPlan | null, slots: [id: string, sets: number][]][] = [
  ['Chest, triceps, calves', 'lifting', WALK, [['flat-press', 4], ['incline-press', 3], ['incline-flye', 3], ['close-grip-press', 3], ['overhead-extension', 3], ['single-leg-calf-raise', 4]]],
  ['Back, biceps, abs', 'lifting', WALK, [['one-arm-row', 4], ['chest-supported-row', 3], ['pullover', 3], ['band-row', 3], ['standing-curl', 4], ['incline-curl', 3], ['ball-crunch', 3]]],
  ['Conditioning', 'conditioning', { kind: 'intervals', label: 'Elliptical intervals', minutes: 22, intervals: 8 }, [['squat-to-press', 3], ['push-up', 3], ['bent-over-row', 3], ['step-back-lunge', 3], ['ball-twist', 3]]],
  ['Shoulders, traps, calves', 'lifting', WALK, [['seated-press', 4], ['lateral-raise', 3], ['rear-delt-raise', 3], ['shrug', 4], ['seated-calf-raise', 4]]],
  ['Legs, abs', 'lifting', { kind: 'easy', label: 'Easy cardio', minutes: 10, optional: true }, [['goblet-squat', 4], ['split-squat', 3], ['romanian-deadlift', 4], ['ball-leg-curl', 3], ['reverse-crunch', 3], ['plank', 3]]],
  ['Rest', 'rest', null, []],
  ['Rest', 'rest', null, []],
]

// Fixed ids and updatedAt 0: two devices seed identical rows, and any real edit
// is newer than the seed, so sync can neither duplicate nor overwrite.
export const SEED_DAYS: ProgramDay[] = days.map(([title, kind, cardio], weekday) => ({
  id: `day-${weekday}`, weekday, title, kind, cardio, updatedAt: 0,
}))

export const SEED_EXERCISES: ProgramExercise[] = days.flatMap(([, , , slots], weekday) =>
  slots.map(([exerciseId, sets], order) => {
    const e = getExercise(exerciseId)
    return {
      id: `day-${weekday}-${exerciseId}`, dayId: `day-${weekday}`, order, exerciseId, sets,
      type: e.type, startWeight: e.startWeight, fixedReps: e.fixedReps ?? null, updatedAt: 0,
    }
  }),
)
