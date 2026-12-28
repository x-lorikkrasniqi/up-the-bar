# Rules

Items marked **(default)** were not discussed in detail. Build them this way, but they are easy to change.

## Words

- **Set**: weight and reps. **Session**: one finished workout.
- **Last time**: the last normal session of this exercise **in this workout**. Bench press in "Push heavy" and in "Push light" have separate reps, weights and last times.
- **Range**: lowest and highest reps, for example 8 to 12.
- **Normal session**: not an easy week. Warm-ups are never part of the sets.

## Full body A and B

The two workouts that are ready to use. 3 sets of each exercise.

- **Full body A**: bench press 8 to 12, squat 6 to 10, barbell row 8 to 12, hanging leg raise 8 to 15.
- **Full body B**: deadlift 5 to 8, overhead press 6 to 10, lat pulldown 8 to 12, lunge 8 to 12.

## Goals

1. Goal for each set = last time's reps for that set + 1, never above the top of the range.
2. No last time for a set: the goal is the bottom of the range.
3. When every set reaches the top of the range, the weight goes up by the exercise's step next time, and every goal goes back to the bottom of the range.
4. Any extra rep with the same weight as last time counts as progress, even if the goal was not reached.
5. If weights were mixed in one session, use the weight of most sets, and the heavier one in a tie. The weight goes up only if every set was at that weight or heavier. **(default)**
6. A set added by hand counts as a normal set next time.
7. With another weight than last time, the weight is compared, not the reps. A set with another weight is left out when reps are counted.
   - Heavier: progress. The goal is the bottom of the range. Say "2.5 kg more than last time", never "reps behind".
   - Lighter: no progress, also with extra reps. Say "2.5 kg less than last time". The goal stays last time's reps + 1.
8. The log screen, the end of an exercise and the summary all follow these rules.

Example: 60 kg for 10, 9, 8 in range 8 to 12. Next goals: 11, 10, 9. After 12, 12, 12: 62.5 kg for 8, 8, 8.

## Stuck

- After 3 sessions in a row at the same weight without more total reps, offer a lighter weight when the exercise opens: 10% less, rounded. 60 becomes 55.
- "Stay at 60 kg" is always possible. Do not ask again for that exercise until 3 more sessions without progress.

## Rounding weights

- Barbell: the nearest weight that can be loaded with the plates turned on in My plates and the exercise's own bar weight. 60 minus 10% is 54, so 55. 80 becomes 72.5. 100 becomes 90.
- Dumbbell, machine, added weight: the nearest multiple of the exercise's step.
- A weight increase must always be a real increase. If the plates cannot make the step, use the next weight they can make.
- Dumbbell weight is for one dumbbell. Bodyweight exercises store only the added weight.

## Records

- Estimated one-rep max: `weight * (1 + reps / 30)`.
- New record: a set with a higher estimate than any earlier normal set of that exercise, in any workout. The first session of an exercise sets the starting point and shows no record screen. **(default)**
- Bodyweight with no added weight: the record is most reps.
- Progress also shows heaviest weight, best set and most lifted in one session.
- Undo, editing or deleting a set recalculates records and goals. Work these out from the sets. Do not store them as the truth.

## Logging

- The rep buttons are a row that swipes sideways, with every number from 1 to 30, or higher when the range or last time is higher. "Other" stays at the right end and opens a number pad. The goal button is mint. Last time's number has an outline.
- The row opens with the goal in view: five numbers and a small part of the next one. When last time was below the range, it opens around that lower goal. After 5 reps in a range of 8 to 12, the goal is 6. After each saved set, it moves to the goal of the next set.
- Only a clear tap saves a set. A swipe, or a touch that stops a moving row, never does.
- With a keyboard, the row is one Tab stop. The arrow keys, Home and End move inside it, and Enter saves.
- The coloured blocks show the range. When reps or a goal are below the range, the blocks start at the lowest one.
- The goal shows the weight: "Aim for 60 kg × 11". Bodyweight exercises keep "Aim for 9 reps". The line below says how it goes, or how the weight differs from last time.
- Under it, one line says when the weight goes up: "12 reps on every set, then 62.5 kg", with the range, step and plates of the exercise. It does not show the first time, when there is no goal yet.
- One tap saves the set, starts the rest timer and moves to the next set. "Undo" shows for 6 seconds and also brings back the timer.
- Tapping an earlier set lets you change it.
- Every tap is saved to the database at once. Closing the app never loses a set, and Home offers "Continue workout".
- Keep the screen on during a workout (Wake Lock). Ask for it again when the app comes back to the front.

## Rest timer

- Save the end time, not a counter, so it is right after the app was in the background.
- Normal rest is 2:00 and can be changed in Settings. Each exercise can have its own rest. -15, +15 and Skip change only the current rest.
- It also starts after the last set of an exercise, with the rest time of the exercise just finished. The small timer shows above the "Next" button and keeps running when the next exercise opens. It does not start after the last set of the whole workout.
- The timer says what the rest is for: "Rest before set 2", or "Rest before Squat" after the last set of an exercise. The full-screen timer uses the same words.
- Only saving reps starts the timer. Changing the weight never does.
- Alert: Sound, Vibrate or Off. Hide Vibrate when the phone does not support it. Play the sound with Web Audio, started by a tap.
- Settings says that it cannot ring while the phone is locked or another app is open.

## Warm-ups

- Offered before set 1 of exercises with weights.
- Barbell: empty bar x 10, 65% x 5, 85% x 3, rounded. Leave out any that are not between the bar and today's weight, and any duplicates. Show the plates for each side.
- Dumbbell and machine: 50% x 10, 75% x 5. **(default)**
- Ticks are only for the current workout. Warm-ups never count for goals, records, sets or kg lifted.

## Notes

- One short note for each exercise. It shows while logging and can be changed there or in Edit exercise.

## Schedule

Weeks start on Monday. Use the phone's local date, stored as `YYYY-MM-DD`. Never use UTC for days.

1. **Fixed days**: a workout for each weekday.
2. **Fixed days, taking turns**: chosen weekdays, and the workouts alternate.
3. **Repeating cycle**: for example push, pull, legs, rest. It ignores weekdays.
4. **Any day**: Home shows the next workout. A weekly goal from 1 to 7. Nothing is ever "missed".

- "Change" on Home changes only today. The plan stays the same.
- A workout done today counts for today's plan, whichever workout it was. **(default)**

### Done early

"Train today instead" on a rest day counts as done early.

- Fixed days: the next normal day of that workout, within 7 days, becomes a rest day. Home says "Done early on Tuesday", with the right day, and "Train today instead" is still there. All other days stay.
- That day is never a missed day.
- Deleting the early workout brings the normal day back. The session remembers the day it stands for, so nothing else has to change.
- Taking turns and the repeating cycle just go on with the workout after it.

### Missed day

- Today is a rest day: offer "Do it today" or "Skip it".
- Today already has a workout: offer the next free day, "Move all back a day", or "Skip it".
- Goals never change because of a missed day. Ask only about the most recent missed workout.
- Do not ask when something was trained since, after more than 6 days, before the first workout, or after a long break. **(default)**
- "Do it today" and adding the forgotten workout take the mark away. After "Skip it" the day stays marked as missed.
- "Move all back a day" with fixed days ends at the next free day. After that, the normal week goes on. In a cycle, everything after it moves too. Without a free day, a fixed week can only skip.
- Taking turns: the missed workout is simply the next one, so on a training day there is nothing to ask. "Skip it" goes on with the workout after it.
- Days before the last change of the plan are not asked about, but they keep their mark in the calendar.

### Long break

- 14 days or more since the last session: show "Welcome back" with weights 10% lighter, rounded, and goals at the bottom of the range. "Use my old weights" is always possible.
- The lighter session becomes the new last time. Records stay.

## Easy week (deload)

- Lasts 7 days, from today or next Monday. It can be ended early or cancelled.
- 10% less weight, rounded. Half the sets, rounded up: 3 becomes 2. Goal: the bottom of the range. No last time, no goal to beat, no records.
- Bodyweight exercises: fewer sets and the bottom of the range. Cardio and holds: the bottom of the range, at most last time.
- Easy sessions are marked as easy. They never count as last time, for stuck, or for records. Afterwards, the old weights and goals are back.
- Suggest one when 3 or more exercises are stuck, but not when there was a break of 7 days or more in the last 14 days, and not within 4 weeks of the last easy week. **(numbers are default)**
- "Not now" hides the suggestion for 7 days. **(default)**
- Optional reminder every 4, 6 or 8 weeks. Off at the start.
- On the chart, the week is a grey strip and the line goes past it with dots.

## Cardio and holds

- Cardio range is in minutes, for example 20 to 30. The goal is a bit more than last time: 2 minutes from 20 minutes up, otherwise 1. **(default)** At the top, add speed and go back to the bottom.
- Treadmill and running use km/h, or mph in lb mode. Bike, stairs and rowing use a level. Distance is optional, in km or miles.
- Holds: a 3-second get-ready count, then count up. Tap anywhere to stop and save. Goal: last time + 5 seconds. When every set reaches the top, add weight or raise the range.
- Steps are 5 seconds and 5 minutes in the editors.
- No GPS, no heart rate, no calories.

## Kilos and pounds

- Store each weight with the unit it was logged in. Convert only for showing, so switching back and forth never changes history.
- lb mode: bar 45, plates 45, 35, 25, 10, 5, 2.5, steps 2.5, 5, 10, 20 or your own.
- kg mode: bar 20, plates 25, 20, 15, 10, 5, 2.5, 1.25, steps 1.25, 2.5, 5, 10 or your own.
- Ask before switching. The next weights are rounded to the new plates: 60 kg becomes 130 lb.

## Old workouts

- Tap a trained day to change, add or delete a set, or delete the whole workout, after a question.
- Tap an empty past day to add a workout, filled in from the last one before that day. It counts like one that was logged on that day.
- The calendar shows one month. The arrows go back to older months, and one month ahead.
- Deleting an exercise or a workout from the plan never deletes old sessions.

## Supplements

- Name and time, and a daily tick on Home. "Add to phone calendar" makes a daily repeating calendar file. The phone's calendar sends the reminder, because a web app without a server cannot.
- No doses and no advice.

## Storage and backup

- Dexie tables: settings, exercises, workouts, workout exercises, schedule, sessions, sets, supplements, supplement ticks, easy weeks. Use a schema version and write migrations.
- Ask for permanent storage with `navigator.storage.persist()`.
- Backup is one JSON file with a format version. Check the whole file before importing. Import replaces everything in one transaction, after a question. A bad file changes nothing and shows a clear message.
- Home shows how old the backup is. After 30 days, the tile turns light and says "Back up now".

## Installing and updating

- The app lives at `/app/` with its own manifest. The website is at `/`.
- On iPhone, the home screen app has its own storage, separate from Safari. So in a browser, show "Install first" before setup. Installing must happen from the `/app/` page. The website's install section must send people there first.
- On Android, use the browser's install prompt when it is available, and show manual steps when it is not.
- When a new version is ready, show a small "Update" button. Never reload during a workout.

## Look

| Name | Value |
|---|---|
| Background | `#000000` |
| Panel | `#1f2423` |
| Line | `#39403f` |
| Text | `#f3f1e7` |
| Muted text | `#b0b8b6` |
| Muted text on panel | `#c9cfcd` |
| Last time | `#7d8785` |
| Mint: progress and main button | `#5fe0b0` |
| Easy week | `#c9cfcd` |
| Delete, missed | `#ff9d85` |

Plates in kg: 25 `#e5533f`, 20 `#4a86e8`, 15 `#ffc629`, 10 `#3fae6a`, 5 `#f3f1e7`, 2.5 `#e5533f`, 1.25 `#dfe6e6`.
Plates in lb: 45 `#4a86e8`, 35 `#ffc629`, 25 `#3fae6a`, 10 `#f3f1e7`, 5 `#e5533f`, 2.5 `#dfe6e6`.

Name: Up the Bar. Slogan: "Up the kilos.", or "Up the weight." in lb. Write "Open the app", never "Open Up the Bar".

## Not in the first version

Accounts, social features, calories, a server, light mode, other languages, supersets, body weight tracking, badges, GPS, heart rate.
