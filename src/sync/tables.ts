/** The synced tables and the fields each one sends. The online names are the same words in snake_case. */
export const TABLES = {
  settings: ['id', 'startDate', 'dumbbells', 'restMain', 'restOther', 'updatedAt'],
  programDays: ['id', 'weekday', 'title', 'kind', 'cardio', 'updatedAt'],
  programExercises: ['id', 'dayId', 'order', 'exerciseId', 'type', 'sets', 'startWeight', 'fixedReps', 'updatedAt'],
  sessions: ['id', 'slot', 'week', 'date', 'title', 'kind', 'status', 'startedAt', 'finishedAt', 'note', 'cardioPlan', 'deleted', 'updatedAt'],
  sessionExercises: ['id', 'sessionId', 'order', 'exerciseId', 'target', 'plannedExerciseId', 'planned', 'note', 'deleted', 'updatedAt'],
  sets: ['id', 'sessionId', 'sessionExerciseId', 'exerciseId', 'kind', 'weight', 'reps', 'rir', 'loggedAt', 'deleted', 'updatedAt'],
  cardio: ['id', 'sessionId', 'date', 'type', 'minutes', 'speed', 'incline', 'distance', 'effort', 'intervals', 'deleted', 'updatedAt'],
  guides: ['id', 'cues', 'video', 'painful', 'deleted', 'updatedAt'],
} as const

export type TableName = keyof typeof TABLES
export const TABLE_NAMES = Object.keys(TABLES) as TableName[]

export type LocalRow = { id: string; updatedAt: number; dirty?: 0 | 1 } & Record<string, unknown>
export type RemoteRow = Record<string, unknown>

export const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

export const toRemote = (table: TableName, row: LocalRow): RemoteRow =>
  Object.fromEntries(TABLES[table].map((f) => [snake(f), row[f] ?? null]))

export const toLocal = (table: TableName, row: RemoteRow): LocalRow =>
  ({ ...Object.fromEntries(TABLES[table].map((f) => [f, row[snake(f)]])), dirty: 0 }) as LocalRow
