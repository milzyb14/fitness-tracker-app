# Build my fitness tracker

Build me a personal fitness tracker that I'll use on my phone at the gym and on my computer at home, with data synced between them. I'm the only user. My priorities, in order: fat loss, building muscle, general fitness.

I'm a computer science student. I know Python, Java, HTML/CSS and GitHub, so briefly explain the TypeScript, React and database decisions as you go.

## How to work

1. Read this whole file, then show me a short plan. Ask only questions that block you.
2. Build in the phases below. After each phase, run the tests, tell me what to try, and wait for my OK.
3. Keep it simple. Don't add features I didn't ask for.
4. Save the key decisions and commands in `CLAUDE.md`.
5. Never commit secrets. Use `.env.local` and provide `.env.example`.
6. When I need to create an account or change a dashboard setting, give me exact steps.

## Suggested stack

Use this unless you have a strong reason not to. If so, tell me before changing it.

- React, TypeScript and Vite, built as an installable web app (PWA)
- Supabase for login, Postgres and sync, with row-level security on every table
- IndexedDB for offline logging
- Recharts for charts, Vitest for unit tests, Playwright for the main workout flow
- Free hosting such as Vercel or Cloudflare Pages

## Must-haves

- **Gym-first design:** large tap targets, one-handed use, dark mode, number keypad. Logging a set should take 2 taps when I hit the suggested weight and reps.
- **Offline:** a workout must never be lost if the gym signal drops. Save locally first and sync later. Use client-generated UUIDs so retries don't create duplicates. If one record was edited on two devices, the latest edit wins.
- **Editable:** I can edit or delete any entry, swap an exercise, skip or move a workout, and change targets.
- **Export:** download all my data as JSON and CSV.
- **Units:** pounds, inches, miles. Dates use my local time zone. Weeks start Monday.

## My profile (editable in settings)

- Age 31, 6'0", about 190 lb
- Returning after a few years off
- Daily targets: 2,250 calories, 150-180 g protein
- Gym: dumbbells (assume 5-60 lb in 5 lb steps; let me edit the list), adjustable bench, treadmills, ellipticals, stability balls, medicine balls, bands, mats
- Home: yoga mat, blocks, foam roller, two dumbbells up to 25 lb

## Goals (editable starting suggestions)

Program runs 14 weeks, Monday 2026-12-28 to Sunday 2027-04-04. Make the start date editable and shift everything with it.

- Body weight: 190 to about 180 lb
- Waist: down 2 inches from my first measurement
- Flat dumbbell press: 45 lb each x 8
- One-arm row: 50 lb x 10
- Goblet squat: 60 lb x 10
- Incline walk: 30 min at 3.5 mph and 10%
- Consistency: complete at least 63 of 70 planned sessions

Show each goal's start, current value, target and progress. Let me add, edit and archive goals.

## Program

**Weeks 1-2, ramp-up:** 2 sets of every exercise. Main and isolation 12-15 reps, calves 15-20, abs 12-15. No intensity techniques.

**Weeks 3-14:** three 4-week cycles using full sets and these reps:

| Cycle week | Main | Isolation | Calves | Abs | Last set, isolation only |
|---|---|---|---|---|---|
| 1 | 12-15 | 12-15 | 25-30 | 20-30 | Rest-pause |
| 2 | 9-11 | 9-11 | 15-20 | 15-19 | Rest-pause |
| 3 | 6-8 | 8-10 | 10-14 | 10-14 | Drop set |
| 4 | 5-6 | 8-10 | 10-12 | 10-12 | Drop set |

- **Rest-pause:** rest 15 seconds after the last set, then do more reps.
- **Drop set:** reduce to that cycle's week 1 weight and continue.
- Exercises marked "fixed" keep their listed reps every week.
- Weights are per dumbbell. "BW" means bodyweight.

### Monday: chest, triceps, calves

| Exercise | Type | Sets | Start |
|---|---|---|---|
| Flat dumbbell press | Main | 4 | 25 |
| Incline dumbbell press | Main | 3 | 20 |
| Incline flye | Isolation | 3 | 10 |
| Close-grip dumbbell press | Main | 3 | 20 |
| Overhead triceps extension (one dumbbell) | Isolation | 3 | 20 |
| Single-leg calf raise | Calves | 4 | BW |

Then 20 min incline walk (about 3 mph, 5-8%).

### Tuesday: back, biceps, abs

| Exercise | Type | Sets | Start |
|---|---|---|---|
| One-arm dumbbell row | Main | 4 | 30 |
| Chest-supported incline row | Main | 3 | 20 |
| Dumbbell pullover (one dumbbell) | Isolation | 3 | 25 |
| Seated band row | Fixed 15-20 | 3 | Band |
| Standing dumbbell curl | Isolation | 4 | 15 |
| Incline curl | Isolation | 3 | 10 |
| Stability ball crunch | Abs | 3 | BW |

Then 20 min incline walk.

### Wednesday: conditioning

- 5 min easy elliptical
- 3 rounds, 90 sec rest between: dumbbell squat to press x 10, push-ups x 10-15, bent-over row x 12, step-back lunge x 8 per leg, medicine ball Russian twist x 10 per side
- Elliptical: 8 x (30 sec hard, 60 sec easy)
- 5 min easy cooldown

During ramp-up, use 2 rounds and 5 intervals.

### Thursday: shoulders, traps, calves

| Exercise | Type | Sets | Start |
|---|---|---|---|
| Seated dumbbell press | Main | 4 | 15 |
| Lateral raise | Isolation | 3 | 10 |
| Bent-over rear delt raise | Isolation | 3 | 5 |
| Dumbbell shrug | Main | 4 | 35 |
| Seated calf raise, dumbbells on knees | Calves | 4 | 25 |

Then 20 min incline walk.

### Friday: legs, abs

| Exercise | Type | Sets | Start |
|---|---|---|---|
| Goblet squat (one dumbbell) | Main | 4 | 35 |
| Bulgarian split squat | Main | 3 | BW |
| Dumbbell Romanian deadlift | Main | 4 | 30 |
| Stability ball hamstring curl | Fixed 10-15 | 3 | BW |
| Reverse crunch | Abs | 3 | BW |
| Plank | Fixed 60 sec | 3 | BW |

Optional 10 min easy cardio.

### Saturday and Sunday: rest

Optional walk, foam rolling and stretching. Rest days never break a streak.

## Next-weight suggestions

Put this in pure functions with thorough unit tests. For each set I log weight, reps and optional reps in reserve (RIR, how many more I could have done; default 2).

For weighted main and isolation lifts, apply in this order:

1. **No history:** use the starting weight.
2. **Same cycle week exists in the previous cycle:** use that weight plus 5 lb if every set reached the bottom of the range with average RIR of at least 1. Otherwise repeat it.
3. **Otherwise:** estimate from the best set of the last session, excluding warm-up, rest-pause and drop sets:
   - `e1RM = weight * (1 + (reps + RIR) / 30)`
   - `suggested = e1RM / (1 + (midpoint of target reps + 2) / 30)`
   - Round down to an available dumbbell.
   - Limit the increase to 10% or one dumbbell step, whichever is larger.
4. **Missed the bottom of the range on 2 or more sets last time:** don't suggest an increase over that weight unless rep targets are higher; in that case, suggest less or the same.
5. **Above my heaviest dumbbell:** suggest the heaviest, plus a 3-4 second lowering phase or more reps.

For bodyweight, band, calf and ab work, suggest one more rep than last time until I reach the top of the range, then suggest a harder variation or added weight.

Always show a one-line reason for the suggestion and let me override it. If I mark an exercise as painful, don't suggest progress on it; offer a swap and show a note to stop if pain is sharp or continues.

## Form guide (high priority)

I have a hard time finding good form visuals. I need to see exactly what to do without leaving my workout.

**On the Workout screen:** show a looping animation of the current exercise moving smoothly through the full rep. A fade or flip between two photos does not count. Tapping it opens the full guide:

- Large animation with play/pause, half speed, and a slider to scrub through the rep
- A real video demo, playable inside the app
- The two reference photos, side by side
- Setup, movement and "avoid" cues from the table below
- Where I should feel it, and the muscles worked
- Tempo: about 1 second up, 2-3 seconds down. Exhale on the effort, inhale on the way down
- My own saved cues

Also add a searchable **Exercise library**. If I swap an exercise, its guide must appear too. All program visuals must work offline.

### Animations (all 29 exercises, work offline)

- Build one reusable 2D human figure in SVG with a jointed skeleton: head, torso, hips, and upper and lower arms and legs, hands and feet. Give it solid, rounded body shapes, not stick lines.
- Define each exercise as data: camera view, equipment, joint positions at 3-5 key moments of the rep, and timing. The same player animates all of them.
- Use inverse kinematics so planted hands and feet stay still, hands stay on the weights, and limbs never change length or bend the wrong way.
- Move with realistic easing: about 1 second up, 2-3 seconds down, short pause at each end. Weights and hands should follow a natural path.
- Choose the view that shows the form best: usually side view, but front view for lateral raises and shrugs.
- Draw the bench, dumbbells, ball, band or mat. Highlight the working muscles.
- Show one or two short labels at the right moment, such as "hips back" or "elbows in".
- Plank is a hold, so show gentle breathing and a correct body line.
- Match the start and end poses to the reference photos and the cues below.
- If my phone has reduced motion turned on, start paused.

**Make three first:** goblet squat, one-arm row and flat dumbbell press. Render at least 8 frames across each rep, look at them, and fix anything wrong. Then show me the moving versions and wait for my OK before making the rest. Check every remaining exercise the same way.

### Real video demos (need internet)

- For each exercise, find a short YouTube form demo from an established trainer or fitness organization that allows embedding. Confirm the link works and the title matches the exact exercise. Give me the full list to approve.
- Play it with YouTube's official embedded player, muted, starting at the demonstration. Never download or copy the videos.
- Let me swap in another link and set start and end times to loop.
- If no video is saved or it won't load, show a button that searches YouTube for the exercise name plus "proper form".

### Reference photos

**Image source:** https://github.com/yuhonas/free-exercise-db has two photos per exercise plus written instructions, and its license file releases it into the public domain. Images are at `exercises/<ID>/0.jpg` and `1.jpg`; data is in `dist/exercises.json`. Copy only what the program needs into the app, and compress it. Don't hotlink. Don't copy images or videos from other websites.

Look at each image pair before using it, and put the positions in the right order. Use the cues below over the database's instructions where they differ.

| Exercise | Image ID | Setup | Movement | Avoid |
|---|---|---|---|---|
| Flat dumbbell press | `Dumbbell_Bench_Press` | Feet flat, shoulder blades back and down | Lower to chest level, elbows about 45 degrees from body, press up | Elbows flared straight out, bouncing |
| Incline dumbbell press | `Incline_Dumbbell_Press` | Bench at about 30 degrees, shoulder blades back | Lower to upper chest, press up | Bench too steep, lower back arching hard |
| Incline flye | `Incline_Dumbbell_Flyes` | Bench at 30 degrees, slight elbow bend | Open arms wide until chest stretches, close like a hug | Going too deep, turning it into a press |
| Close-grip dumbbell press | `Close-Grip_Dumbbell_Press` | Dumbbells touching, palms facing in | Lower to mid-chest with elbows close to body, press | Elbows drifting wide |
| Overhead triceps extension | `Standing_Dumbbell_Triceps_Extension` | Hold one dumbbell overhead with both hands, ribs down | Bend elbows to lower behind head, straighten | Arching back, elbows swinging |
| Single-leg calf raise | CUSTOM | Stand on one foot, hold a wall | Rise as high as possible, pause 1 sec, lower slowly | Bouncing, bending the knee |
| One-arm row | `One-Arm_Dumbbell_Row` | Hand and knee on bench, back flat | Pull elbow toward hip, lower fully | Twisting, shrugging |
| Chest-supported row | `Dumbbell_Incline_Row` | Chest on incline bench, arms hanging | Pull elbows back, squeeze shoulder blades | Lifting chest off bench |
| Dumbbell pullover | `Straight-Arm_Dumbbell_Pullover` | Upper back on bench, hips low, slight elbow bend | Lower behind head until you feel a stretch, pull back over chest | Ribs flaring, forcing range |
| Seated band row | CUSTOM | Sit tall, legs out, band secured around both feet | Pull hands to lower ribs, pause, return slowly | Leaning back, band slipping off feet |
| Standing curl | `Dumbbell_Bicep_Curl` | Stand tall, elbows by sides | Curl up, lower all the way | Swinging, elbows moving forward |
| Incline curl | `Incline_Dumbbell_Curl` | Bench at about 60 degrees, arms hanging | Curl without moving upper arms | Shoulders rolling forward |
| Stability ball crunch | `Exercise_Ball_Crunch` | Lower back on ball, feet wide | Curl ribs toward hips, lower slowly | Pulling on neck |
| Seated dumbbell press | `Dumbbell_Shoulder_Press` | Bench nearly upright, dumbbells at ear height | Press up, lower with control | Lower back arching off pad |
| Lateral raise | `Side_Lateral_Raise` | Slight elbow bend, slight forward lean | Raise out to shoulder height, lower slowly | Swinging, shrugging |
| Rear delt raise | `Seated_Bent-Over_Rear_Delt_Raise` | Hinge forward, back flat, slight elbow bend | Open arms out to the sides, lower slowly | Rounding back, using momentum |
| Dumbbell shrug | `Dumbbell_Shrug` | Stand tall, arms straight | Lift shoulders straight up, pause, lower | Rolling shoulders |
| Seated calf raise | CUSTOM | Feet flat, dumbbells resting on lower thighs near knees | Raise heels high, pause, lower | Bouncing, dumbbells on kneecaps |
| Goblet squat | `Goblet_Squat` | Dumbbell at chest, feet about shoulder width | Sit down between hips, chest up, drive through whole foot | Knees caving in, heels lifting |
| Bulgarian split squat | `Split_Squat_with_Dumbbells` | Back foot on bench, front foot well forward | Lower straight down, push through front foot | Front heel lifting, pushing off back foot |
| Romanian deadlift | `Stiff-Legged_Dumbbell_Deadlift` | Soft knees, dumbbells close to legs | Push hips back until hamstrings stretch, stand by driving hips forward | Rounding back, squatting it |
| Ball hamstring curl | `Ball_Leg_Curl` | On back, heels on ball, hips lifted | Pull ball toward you, keep hips up, extend slowly | Hips dropping |
| Reverse crunch | `Reverse_Crunch` | On back, knees bent, arms down | Curl hips off floor, lower slowly | Swinging legs |
| Plank | `Plank` (position photo only) | Elbows under shoulders, body straight | Squeeze glutes and abs, keep breathing | Hips sagging or piking |
| Squat to press | CUSTOM | Dumbbells at shoulders, feet shoulder width | Squat, stand up, press overhead | Pressing before standing, arching back |
| Push-up | `Pushups` | Hands just wider than shoulders, body straight | Lower chest toward floor, press up | Hips sagging, elbows straight out |
| Bent-over row | `Bent_Over_Two-Dumbbell_Row` | Hinge at hips, back flat | Pull elbows toward hips, lower | Rounding back, standing up as you pull |
| Step-back lunge | `Dumbbell_Rear_Lunge` | Stand tall | Step back, lower straight down, push through front foot | Front knee caving in, short step |
| Medicine ball twist | `Russian_Twist` | Sit, lean back slightly, chest tall | Rotate ribs and shoulders side to side | Rounding back, moving only arms |

**CUSTOM exercises** have no accurate photo in that library. Build those four animations from the cues and the approved video, and leave the photo area out. Don't show a similar but wrong exercise as a substitute.

## Screens

1. **Today:** planned workout, start button, calories and protein so far, quick weight entry, weekly completion.
2. **Workout:** current exercise, last performance, suggestion, moving form animation, set logging, notes, swap and rest timer.
3. **Nutrition:** quick-add calories and protein, saved meals, daily totals. No food database or barcode scanner in version 1.
4. **Progress:** charts and personal records.
5. **Plan:** calendar and program editor.
6. **Exercise library:** searchable form guides.
7. **Settings:** profile, goals, equipment, reminders, export.

**Rest timer:** starts after each logged set. Default 120 sec for main lifts, 60 sec for others, editable. Calculate it from timestamps so it's correct after the phone locks. Use sound and vibration where supported, and keep the screen awake during a workout if possible.

**Cardio log:** type, minutes, speed, incline, distance and effort from 1 to 10, plus conditioning rounds and intervals.

**Progress charts:** 7-day average weight with faint daily points, waist, estimated strength by lift, weekly sets by muscle, weekly average calories and protein, and cardio minutes. Track records for heaviest weight, most reps at a weight and best estimated 1-rep max.

**Weekly check-in:** every Sunday, summarize workouts completed, average weight change, nutrition averages and records.
- Aim for 0.5-1 lb lost per week.
- If average weight is flat for 3 weeks, and I logged food at least 5 days each week, suggest cutting 150 calories or adding walking. Never change it automatically.
- If I lose more than 2 lb a week for 2 weeks after the first 2 weeks, suggest eating 150-200 more calories.
- Never suggest a target under 2,000 calories.

**Streaks:** count weeks with at least 4 of 5 planned sessions, not consecutive days. Keep the tone encouraging and never shame a missed day or a high-calorie day.

**Reminders:** optional workout, weigh-in and Sunday check-in reminders at times I choose. Use web push with a scheduled server function. Explain any phone limits, including that iPhones need the app added to the Home Screen first.

## Data model

Propose a schema that covers: profile, goals, exercises, program days and exercises, workout sessions, sets, cardio, body metrics, nutrition entries, saved meals, and reminder settings. Store what was planned as well as what I did, so editing the program never changes my history.

## Phases

1. **Core logging:** project setup, seeded program, Today and Workout screens, local saving, rest timer, then form animations and videos.
2. **Smart suggestions:** progression rules and unit tests.
3. **Sync:** login, database, row-level security, offline queue, deployment, phone installation.
4. **Tracking:** body metrics, nutrition, cardio, goals.
5. **Insights:** charts, records, weekly check-in, streaks, export.
6. **Reminders:** push notifications.

## Done means

- I can finish and log a full workout in airplane mode, reconnect, and see it once on my computer.
- Closing the app mid-workout loses nothing.
- Every program day and week shows the right exercises, sets and reps, including ramp-up.
- Every exercise shows a smooth, correct animation and cues, including in airplane mode. Each has an approved video or a working search button when online.
- Suggestion tests cover first use, normal progress, missed reps, a new cycle, bodyweight exercises and the heaviest-dumbbell limit.
- One account can't read another account's data.
- The app works well at 375 px wide and on a desktop.

Start by giving me your plan for Phase 1.
