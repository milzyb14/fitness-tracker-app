import type { Exercise } from './types'

// Form-guide content ships with the app, so it is code rather than database rows:
// always available offline, and improved by a normal update.
const list: Exercise[] = [
  // Monday
  { id: 'flat-press', name: 'Flat dumbbell press', type: 'main', load: 'dumbbell', startWeight: 25, muscles: ['Chest', 'Triceps', 'Front delts'], imageId: 'Dumbbell_Bench_Press',
    setup: 'Feet flat, shoulder blades back and down', movement: 'Lower to chest level, elbows about 45 degrees from body, press up', avoid: 'Elbows flared straight out, bouncing' },
  { id: 'incline-press', name: 'Incline dumbbell press', type: 'main', load: 'dumbbell', startWeight: 20, muscles: ['Chest', 'Front delts', 'Triceps'], imageId: 'Incline_Dumbbell_Press',
    setup: 'Bench at about 30 degrees, shoulder blades back', movement: 'Lower to upper chest, press up', avoid: 'Bench too steep, lower back arching hard' },
  { id: 'incline-flye', name: 'Incline flye', type: 'isolation', load: 'dumbbell', startWeight: 10, muscles: ['Chest'], imageId: 'Incline_Dumbbell_Flyes',
    setup: 'Bench at 30 degrees, slight elbow bend', movement: 'Open arms wide until chest stretches, close like a hug', avoid: 'Going too deep, turning it into a press' },
  { id: 'close-grip-press', name: 'Close-grip dumbbell press', type: 'main', load: 'dumbbell', startWeight: 20, muscles: ['Triceps', 'Chest'], imageId: 'Close-Grip_Dumbbell_Press',
    setup: 'Dumbbells touching, palms facing in', movement: 'Lower to mid-chest with elbows close to body, press', avoid: 'Elbows drifting wide' },
  { id: 'overhead-extension', name: 'Overhead triceps extension', type: 'isolation', load: 'dumbbell', startWeight: 20, single: true, muscles: ['Triceps'], imageId: 'Standing_Dumbbell_Triceps_Extension',
    setup: 'Hold one dumbbell overhead with both hands, ribs down', movement: 'Bend elbows to lower behind head, straighten', avoid: 'Arching back, elbows swinging' },
  { id: 'single-leg-calf-raise', name: 'Single-leg calf raise', type: 'calves', load: 'bodyweight', startWeight: null, perSide: true, muscles: ['Calves'],
    setup: 'Stand on one foot, hold a wall', movement: 'Rise as high as possible, pause 1 sec, lower slowly', avoid: 'Bouncing, bending the knee' },

  // Tuesday
  { id: 'one-arm-row', name: 'One-arm dumbbell row', type: 'main', load: 'dumbbell', startWeight: 30, single: true, perSide: true, muscles: ['Back', 'Biceps'], imageId: 'One-Arm_Dumbbell_Row',
    setup: 'Hand and knee on bench, back flat', movement: 'Pull elbow toward hip, lower fully', avoid: 'Twisting, shrugging' },
  { id: 'chest-supported-row', name: 'Chest-supported incline row', type: 'main', load: 'dumbbell', startWeight: 20, muscles: ['Back', 'Rear delts', 'Biceps'], imageId: 'Dumbbell_Incline_Row',
    setup: 'Chest on incline bench, arms hanging', movement: 'Pull elbows back, squeeze shoulder blades', avoid: 'Lifting chest off bench' },
  { id: 'pullover', name: 'Dumbbell pullover', type: 'isolation', load: 'dumbbell', startWeight: 25, single: true, muscles: ['Back', 'Chest'], imageId: 'Straight-Arm_Dumbbell_Pullover',
    setup: 'Upper back on bench, hips low, slight elbow bend', movement: 'Lower behind head until you feel a stretch, pull back over chest', avoid: 'Ribs flaring, forcing range' },
  { id: 'band-row', name: 'Seated band row', type: 'fixed', load: 'band', startWeight: null, fixedReps: [15, 20], muscles: ['Back', 'Biceps'],
    setup: 'Sit tall, legs out, band secured around both feet', movement: 'Pull hands to lower ribs, pause, return slowly', avoid: 'Leaning back, band slipping off feet' },
  { id: 'standing-curl', name: 'Standing dumbbell curl', type: 'isolation', load: 'dumbbell', startWeight: 15, muscles: ['Biceps'], imageId: 'Dumbbell_Bicep_Curl',
    setup: 'Stand tall, elbows by sides', movement: 'Curl up, lower all the way', avoid: 'Swinging, elbows moving forward' },
  { id: 'incline-curl', name: 'Incline curl', type: 'isolation', load: 'dumbbell', startWeight: 10, muscles: ['Biceps'], imageId: 'Incline_Dumbbell_Curl',
    setup: 'Bench at about 60 degrees, arms hanging', movement: 'Curl without moving upper arms', avoid: 'Shoulders rolling forward' },
  { id: 'ball-crunch', name: 'Stability ball crunch', type: 'abs', load: 'bodyweight', startWeight: null, muscles: ['Abs'], imageId: 'Exercise_Ball_Crunch',
    setup: 'Lower back on ball, feet wide', movement: 'Curl ribs toward hips, lower slowly', avoid: 'Pulling on neck' },

  // Wednesday. The brief sets reps but no weights, so these starts are deliberately light.
  { id: 'squat-to-press', name: 'Dumbbell squat to press', type: 'fixed', load: 'dumbbell', startWeight: 15, fixedReps: [10, 10], muscles: ['Quads', 'Glutes', 'Shoulders'],
    setup: 'Dumbbells at shoulders, feet shoulder width', movement: 'Squat, stand up, press overhead', avoid: 'Pressing before standing, arching back' },
  { id: 'push-up', name: 'Push-up', type: 'fixed', load: 'bodyweight', startWeight: null, fixedReps: [10, 15], muscles: ['Chest', 'Triceps', 'Abs'], imageId: 'Pushups',
    setup: 'Hands just wider than shoulders, body straight', movement: 'Lower chest toward floor, press up', avoid: 'Hips sagging, elbows straight out' },
  { id: 'bent-over-row', name: 'Bent-over row', type: 'fixed', load: 'dumbbell', startWeight: 20, fixedReps: [12, 12], muscles: ['Back', 'Biceps'], imageId: 'Bent_Over_Two-Dumbbell_Row',
    setup: 'Hinge at hips, back flat', movement: 'Pull elbows toward hips, lower', avoid: 'Rounding back, standing up as you pull' },
  { id: 'step-back-lunge', name: 'Step-back lunge', type: 'fixed', load: 'dumbbell', startWeight: 10, perSide: true, fixedReps: [8, 8], muscles: ['Quads', 'Glutes'], imageId: 'Dumbbell_Rear_Lunge',
    setup: 'Stand tall', movement: 'Step back, lower straight down, push through front foot', avoid: 'Front knee caving in, short step' },
  { id: 'ball-twist', name: 'Medicine ball Russian twist', type: 'fixed', load: 'ball', startWeight: 8, perSide: true, fixedReps: [10, 10], muscles: ['Obliques', 'Abs'], imageId: 'Russian_Twist',
    setup: 'Sit, lean back slightly, chest tall', movement: 'Rotate ribs and shoulders side to side', avoid: 'Rounding back, moving only arms' },

  // Thursday
  { id: 'seated-press', name: 'Seated dumbbell press', type: 'main', load: 'dumbbell', startWeight: 15, muscles: ['Shoulders', 'Triceps'], imageId: 'Dumbbell_Shoulder_Press',
    setup: 'Bench nearly upright, dumbbells at ear height', movement: 'Press up, lower with control', avoid: 'Lower back arching off pad' },
  { id: 'lateral-raise', name: 'Lateral raise', type: 'isolation', load: 'dumbbell', startWeight: 10, muscles: ['Shoulders'], imageId: 'Side_Lateral_Raise',
    setup: 'Slight elbow bend, slight forward lean', movement: 'Raise out to shoulder height, lower slowly', avoid: 'Swinging, shrugging' },
  { id: 'rear-delt-raise', name: 'Bent-over rear delt raise', type: 'isolation', load: 'dumbbell', startWeight: 5, muscles: ['Rear delts', 'Shoulders'], imageId: 'Seated_Bent-Over_Rear_Delt_Raise',
    setup: 'Hinge forward, back flat, slight elbow bend', movement: 'Open arms out to the sides, lower slowly', avoid: 'Rounding back, using momentum' },
  { id: 'shrug', name: 'Dumbbell shrug', type: 'main', load: 'dumbbell', startWeight: 35, muscles: ['Traps'], imageId: 'Dumbbell_Shrug',
    setup: 'Stand tall, arms straight', movement: 'Lift shoulders straight up, pause, lower', avoid: 'Rolling shoulders' },
  { id: 'seated-calf-raise', name: 'Seated calf raise', type: 'calves', load: 'dumbbell', startWeight: 25, muscles: ['Calves'],
    setup: 'Feet flat, dumbbells resting on lower thighs near knees', movement: 'Raise heels high, pause, lower', avoid: 'Bouncing, dumbbells on kneecaps' },

  // Friday
  { id: 'goblet-squat', name: 'Goblet squat', type: 'main', load: 'dumbbell', startWeight: 35, single: true, muscles: ['Quads', 'Glutes'], imageId: 'Goblet_Squat',
    setup: 'Dumbbell at chest, feet about shoulder width', movement: 'Sit down between hips, chest up, drive through whole foot', avoid: 'Knees caving in, heels lifting' },
  { id: 'split-squat', name: 'Bulgarian split squat', type: 'main', load: 'bodyweight', startWeight: null, perSide: true, muscles: ['Quads', 'Glutes'], imageId: 'Split_Squat_with_Dumbbells',
    setup: 'Back foot on bench, front foot well forward', movement: 'Lower straight down, push through front foot', avoid: 'Front heel lifting, pushing off back foot' },
  { id: 'romanian-deadlift', name: 'Dumbbell Romanian deadlift', type: 'main', load: 'dumbbell', startWeight: 30, muscles: ['Hamstrings', 'Glutes'], imageId: 'Stiff-Legged_Dumbbell_Deadlift',
    setup: 'Soft knees, dumbbells close to legs', movement: 'Push hips back until hamstrings stretch, stand by driving hips forward', avoid: 'Rounding back, squatting it' },
  { id: 'ball-leg-curl', name: 'Stability ball hamstring curl', type: 'fixed', load: 'bodyweight', startWeight: null, fixedReps: [10, 15], muscles: ['Hamstrings', 'Glutes'], imageId: 'Ball_Leg_Curl',
    setup: 'On back, heels on ball, hips lifted', movement: 'Pull ball toward you, keep hips up, extend slowly', avoid: 'Hips dropping' },
  { id: 'reverse-crunch', name: 'Reverse crunch', type: 'abs', load: 'bodyweight', startWeight: null, muscles: ['Abs'], imageId: 'Reverse_Crunch',
    setup: 'On back, knees bent, arms down', movement: 'Curl hips off floor, lower slowly', avoid: 'Swinging legs' },
  { id: 'plank', name: 'Plank', type: 'fixed', load: 'bodyweight', startWeight: null, unit: 'sec', fixedReps: [60, 60], muscles: ['Abs', 'Obliques'], imageId: 'Plank',
    setup: 'Elbows under shoulders, body straight', movement: 'Squeeze glutes and abs, keep breathing', avoid: 'Hips sagging or piking' },
]

export const EXERCISES: ReadonlyMap<string, Exercise> = new Map(list.map((e) => [e.id, e]))

export function getExercise(id: string): Exercise {
  const e = EXERCISES.get(id)
  if (!e) throw new Error(`Unknown exercise: ${id}`)
  return e
}

/** Matches the name or a muscle. An empty search returns everything, in program order. */
export function searchExercises(query: string): Exercise[] {
  const q = query.trim().toLowerCase()
  return list.filter((e) => `${e.name} ${e.muscles.join(' ')}`.toLowerCase().includes(q))
}
