# Up the Bar

**Up the kilos.** [upthebar.app](https://upthebar.app) is a free workout app for progressive overload. It remembers what you lifted last time and tells you what to beat today.

- Log a set with one tap and see last time next to today
- Add reps first, then weight
- Plans, missed days, easy weeks, cardio and planks
- Works offline, no account, your workouts stay on your phone

## Built with

React, TypeScript, Vite, Dexie (IndexedDB), vite-plugin-pwa, Vitest.

## Run it

You need Node 22.19 or newer. With [nvm](https://github.com/nvm-sh/nvm), `nvm use` picks the right version from `.nvmrc`.

```bash
npm install
npm run dev
```

To try another day, open `/app/?today=2027-01-05` with `npm run dev`. The whole app acts as if it is that day, until you open `/app/?today=off`. Workouts you save on a test date stay saved. This is not in the production build.

## Put it on your phone

**iPhone**

1. Open https://upthebar.app/app/ in Safari.
2. Tap the Share button. Can’t see it? Tap the three dots first.
3. Choose “Add to Home Screen”.
4. Tap Add.

**Android**

1. Open https://upthebar.app/app/ in Chrome.
2. Tap “Install the app”, or the menu with three dots and then “Add to Home screen” or “Install app”.
3. Tap Install.

Then always open it from your home screen. On an iPhone, workouts saved in Safari don’t move to the app.

## Online

Cloudflare puts every push to `main` online at https://upthebar.app. The settings are in `wrangler.jsonc`, and they win over the dashboard at every deploy. So change the domain there, not only in the dashboard.

The website is at `/` and the app at `/app/`. The pictures of the app on the website come from the real app: `npm run screens` takes them again. It needs Chrome.

The design is in `design/`, and the build plan is in `docs/PLAN.md`.
