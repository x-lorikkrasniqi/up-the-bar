# Up the Bar

**Up the kilos.** A free workout app for progressive overload. It remembers what you lifted last time and tells you what to beat today.

- Log a set with one tap and see last time next to today
- Add reps first, then weight
- Plans, missed days, easy weeks, cardio and planks
- Works offline, no account, your workouts stay on your phone

## Built with

React, TypeScript, Vite, Dexie (IndexedDB), vite-plugin-pwa, Vitest.

## Run it

You need Node 22.12 or newer. With [nvm](https://github.com/nvm-sh/nvm), `nvm use` picks the right version from `.nvmrc`.

```bash
npm install
npm run dev
```

To try another day, open `/app/?today=2027-01-05` with `npm run dev`. The whole app acts as if it is that day, until you open `/app/?today=off`. Workouts you save on a test date stay saved. This is not in the production build.

The design is in `design/`, and the build plan is in `docs/PLAN.md`.
