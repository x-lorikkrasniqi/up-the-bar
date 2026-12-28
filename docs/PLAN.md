# Build plan

One step at a time. Each step ends with passing tests, a commit, a push, and Lorik trying it.
Folder names in brackets are in `design/screens/`.

## Step 0: empty project

- Vite, React, TypeScript strict, ESLint, Vitest, Dexie, vite-plugin-pwa
- `tokens.css`, the bundled Archivo font, shared parts: button, stepper, bottom sheet, number pad, tab bar
- App at `/app/`, a plain placeholder page at `/`
- Icons made from `design/icon.svg`: 180, 192, 512 and a maskable 512

Done when: an empty app with four tabs runs, installs and opens offline.
Commit: `Step 0: project setup`

## Step 1: log a workout

- Exercises and workouts, with Full body A and B ready to use [4: 07, 10, 11, 12, 14, 19]
- Home with today's workout, change workout, workout in progress, done for today [2: 01, 02, 03, 07, 08]
- Logging: one-tap reps, last time next to today, goal, undo, type weight or reps, add a set, swap, do later, finish [3: 01 to 05, 10 to 13]
- First time with an exercise [1: 08]
- Plates to load, warm-ups, notes [3: 16, 17, 18]
- Rest timer, normal and full screen, with a rest time for each exercise [3: 07]
- New record, weight goes up, stuck, summary [3: 06, 08, 09, 15]
- Settings: rest, alert, my plates, kg or lb with lb plates [5: 03, 05, 08, 09] [3: 20] [4: 18]
- A simple export and import in Settings, so nothing gets lost while testing [5: 03, 04]

Until step 2, the two workouts take turns and Home always shows the next one.

Done when: Lorik can do a full gym session with it, close it in the middle and carry on.
Commit: `Step 1: log a workout, next goal, rest timer`

## Step 2: plans

- Install first, setup, ready-made plans, first day [1: 01 to 07]
- Four kinds of schedule [4: 01 to 06]
- Edit, copy, reorder and delete workouts, heavy and light versions [4: 07, 08, 09] [3: 14]
- Rest day, missed day, busy week, long break [2: 04, 05, 06, 09] [3: 19]
- Calendar, open and fix an old workout, add a forgotten one, delete one [4: 13, 15, 16, 17]
- Easy week, everything except its chart [7: 01 to 06]

Done when: every schedule type and every missed-day choice works across a month change.
Commit: `Step 2: plans, missed days, easy week`

## Step 3: progress and backup

- Chart and records for each exercise, exercise picker, empty state [5: 01, 02] [1: 09]
- Easy weeks shown in grey on the chart [7: 07]
- Home tiles: estimated max, newest record, last backup, reminder after 30 days [2: 10]
- Finish backup: share sheet, version check, clear error messages

Done when: a backup from one phone restores fully on another.
Commit: `Step 3: progress, records, backup`

## Step 4: cardio, planks, supplements

- Cardio with minutes, speed or level, and distance [6: 01, 04 to 09]
- Timed holds with get-ready count and tap to stop [6: 02, 03, 10]
- Supplement tick and phone calendar reminder [5: 06]

Done when: a workout can mix lifting, a plank and cardio, and the summary shows all three.
Commit: `Step 4: cardio, planks, supplements`

## Step 5: website and going online

- The website from `design/source/Website.dc.html`, using the real app screens with example data
- Ask Lorik which email goes in the footer, or remove that line
- Check it on a real iPhone and a real Android phone
- Put it online with Cloudflare Pages connected to the GitHub repo. Give Lorik the steps in simple words, one click at a time
- Write a short "How to install" for iPhone and Android in the README

Done when: he can send a friend the link and they can install it without help.
Commit: `Step 5: website and launch`
