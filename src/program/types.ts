export type RepType = 'main' | 'isolation' | 'calves' | 'abs' | 'fixed'
export type Technique = 'rest-pause' | 'drop'
export type Load = 'dumbbell' | 'bodyweight' | 'band' | 'ball'
export type RepRange = [low: number, high: number]

export interface Exercise {
  id: string
  name: string
  type: RepType
  load: Load
  /** null means bodyweight or band */
  startWeight: number | null
  /** true when a single dumbbell is held, so the weight is not "each" */
  single?: boolean
  perSide?: boolean
  unit?: 'reps' | 'sec'
  fixedReps?: RepRange
  muscles: string[]
  setup: string
  movement: string
  avoid: string
  /** Folder in free-exercise-db; absent for the four exercises with no accurate photo */
  imageId?: string
}

export interface CardioPlan {
  kind: 'walk' | 'intervals' | 'easy'
  label: string
  minutes: number
  speed?: number
  incline?: number
  intervals?: number
  optional?: boolean
}

export interface ProgramDay {
  id: string
  /** 0 = Monday */
  weekday: number
  title: string
  kind: 'lifting' | 'conditioning' | 'rest'
  cardio: CardioPlan | null
  updatedAt: number
}

export interface ProgramExercise {
  id: string
  dayId: string
  order: number
  exerciseId: string
  type: RepType
  sets: number
  startWeight: number | null
  fixedReps: RepRange | null
  updatedAt: number
}

/** What one exercise asks for on one specific day. */
export interface Target {
  sets: number
  low: number
  high: number
  unit: 'reps' | 'sec'
  perSide: boolean
  type: RepType
  technique: Technique | null
  startWeight: number | null
}
