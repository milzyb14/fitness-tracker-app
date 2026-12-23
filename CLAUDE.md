# Fitness tracker

Personal, single-user workout tracker. The full brief is `fitness-tracker-prompt.md`; read it before starting a phase.

## Working agreement
- Build in the brief's phases. After each review point: run tests, say what to try, wait for the user's OK.
- Keep it simple; no unrequested features. Briefly explain TypeScript, React and database choices.
- Capture and look at 12 frames per rep for every animation before showing it.
- Test every screen with Playwright at 375 px and on desktop.
- Small, labelled commits on a branch per phase, pushed to the private GitHub repo.
- Never commit secrets. Real values go in `.env.local`.

## Commands
- `npm run dev`: local dev server
- `npm test`: unit tests (Vitest)
- `npm run build`: typecheck and production build
- `npm run frames -- goblet-squat`: 12 frames per rep into `test-results/frames/` (no name = all)
- `npm run test:e2e`: Playwright against the production build (it builds first)

## Decisions
- **Local first.** Screens read and write only IndexedDB, through Dexie. Sync (`src/sync/`) runs beside it and never blocks a screen.
- **Rows** have a UUID, `updatedAt` (ms) and `deleted`. Deletes are flags so they can sync. Seeded program rows have fixed ids and `updatedAt: 0`, so two devices seed identical rows.
- **Days** are local `YYYY-MM-DD` strings, never UTC timestamps. Weeks start Monday.
- **Slots.** A session remembers its program slot (`w1-d0`), not just a date, so moving a workout or changing the start date keeps history attached.
- **Snapshots.** Starting a workout copies its targets into the session. Program edits never change history.
- **Exercise content is code** (`src/program/exercises.ts`), not database rows, so it works offline and updates with the app.
- **Rest timer** stores its end time, so it is right after the phone locks or the app closes.
- **Animations** compute joints in 3D and project to a flat SVG figure, so limbs keep their true length. To add one: add key poses in `src/figure/animations.ts`, run `npm run frames`, look at the image, then `npm test` checks reach, bend direction, planted hands and feet, smoothness and the cues. Equipment (benches, ball, band, mat, wall) and extra spine moves (`low`, `twist`, `shrug`) are options in `src/figure/motion.ts` and `skeleton.ts`. Only mark an angle in a view that shows it truthfully.
- **Two angles.** Every animation has a `view` and a `second` camera. Upright moves show both side by side (their `aspect` values add up to 1.5); lying-down moves show the second as a small top view that can be swapped to full size. `npm run frames` renders both. Muscles facing away from a camera aren't coloured in it.
- **Reference photos** are in `public/photos/<exercise-id>-1.webp` and `-2.webp`, compressed from free-exercise-db (public domain). Order is start, then end; flat and incline press were reversed to match, and plank uses only its second photo. Captions and notes are in `src/program/photos.ts`.
- **Videos** play in YouTube's official player (`src/components/FormVideo.tsx`), loaded only when I tap play. Approved ids and loop times are in `src/program/videos.ts`; my own link or times are saved as `video` on the `guides` row and win over them. Browser tests use a fake YouTube.
- **Suggestions** are pure functions in `src/lib/suggest.ts`; `performances()` in `src/db/actions.ts` gathers their history. Reps are the middle of the range rounded up, because aiming lower makes the brief's formula drop the weight. I also approved a rule beyond the brief: after hitting the range on every set, never go lighter unless the rep target goes up. Calves and abs compare with the same week of last cycle. Wednesday's fixed-rep dumbbell lifts keep their weight. The reason must stay visible above the log buttons.
- **Painful** is a flag on the `guides` row and stays on until I clear it.
- **My cues** live in the `guides` table, one row per exercise id. New tables need a new `db.version(n)`; never edit an old one.
- Wednesday starting weights are not in the brief; light defaults were chosen (squat to press 15, row 20, lunge 10, ball 8).
- **Sync.** Dexie hooks in `openDb` mark every saved row `dirty`; `syncOnce` uploads dirty rows, then fetches rows with a higher `rev` than last time. The latest `updatedAt` wins, enforced by the `keep_latest` trigger in Postgres. Sync's own writes go through `db.quietly` so they aren't sent back.
- **Online tables** are in `supabase/schema.sql`, run once by hand in the SQL Editor. Later changes go in a new SQL file, never an edit to it. Every table needs `user_id`, row-level security, explicit grants, an entry in `src/sync/tables.ts` and a sample row in `tests/security.test.ts`.
- **One account per device.** A device that has synced for one login refuses another, so two people's workouts can't mix.
- **Same slot on two offline devices:** `mainSession` picks finished over active over planned; both are kept if both were trained.
- **Tests never touch the real account.** `tests/support/` runs `schema.sql` in PGlite (Postgres inside Node), and the browser tests use a stand-in Supabase on port 54399.
- Only `VITE_SUPABASE_URL` and the publishable key go in the app. Never a secret key.
