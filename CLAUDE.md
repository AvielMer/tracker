You are helping me build a personal tracking app for my Android phone.
Path: first a web app (PWA) I can test, then the SAME code wrapped
into an APK with Capacitor. reference/watch_drift.py in this repo is
an older app of mine. Use it as the reference for logic and data
safety (live-reloaded JSON config, never crashing on a bad file,
debounce, editable log, comments that explain WHY), not for the UI.

## Goal
Log things in my life so I can analyze them later. Two kinds:
1. Quick events: unplanned things that just happen (headache, panic
   attack, private items). One tap logs it with date and time.
2. Training: planned sessions (mostly street workout / calisthenics)
   logged in sets with reps or seconds.

## Speed of use is the top priority
- Opens straight to the events screen. One tap = logged.
- Big touch targets, works offline, dark mode.
- Home screen shortcuts (long-press the app icon -> "Log headache",
  "Start training") via the web manifest, and later in the APK.

## Architecture
- Plain HTML, CSS, JavaScript (ES modules). No framework, no build
  step, so the same folder runs on GitHub Pages AND drops into
  Capacitor unchanged.
- All storage goes through ONE module (storage.js) with a small
  interface. Web version: IndexedDB. APK version: Capacitor
  Filesystem. Nothing else in the code may touch storage directly.

## Storage
- Append-only log; never overwrite old entries except explicit
  edit/delete. Writes must be crash-safe.
- APK version: log and config live as visible files in
  Documents/Tracker/ (tracker_log.jsonl, tracker_config.json).
- An open training session is saved after every set, so closing the
  app mid-workout loses nothing; it resumes on next open.
- Export: CSV and full JSON backup. Import a backup to restore.
- My log data must never be committed to this repo.

## Config (tracker_config.json)
- ALL events, exercises, and routines come from this file. Nothing
  is hardcoded in the JavaScript.
- Web version: ships with a default config plus an in-app JSON editor
  with validation and export. APK version: read from
  Documents/Tracker/ and re-read whenever the app comes back to the
  foreground, so I (or an AI) can edit it with any text editor.
- A broken config must never crash the app: keep the last good
  config and show what's wrong.
- I can also add, rename, hide, and reorder items in the app.
- "private": true items show "displayLabel" on screen; the real name
  appears only in the log and exports.
- The default config in the repo contains only neutral examples. I
  add my private items inside the app.

Example:
{
  "events": [
    { "id": "headache", "name": "Headache", "ask": ["intensity"] },
    { "id": "panic", "name": "Panic attack",
      "ask": ["intensity", "duration_min"] },
    { "id": "x1", "name": "My private item", "displayLabel": "X",
      "private": true }
  ],
  "exercises": [
    { "id": "pullups", "name": "Pull-ups", "type": "reps" },
    { "id": "pushups", "name": "Push-ups", "type": "reps" },
    { "id": "dips", "name": "Dips", "type": "reps", "allowWeight": true },
    { "id": "plank", "name": "Plank", "type": "seconds" }
  ],
  "routines": [
    { "id": "upper", "name": "Upper body",
      "exercises": ["pullups", "dips", "pushups"] }
  ]
}

## Events screen
- Grid of big buttons with today's count and time of the last one.
- Tap = logged instantly. Then an optional quick sheet for the "ask"
  fields (intensity 1-10 as one-tap chips); skippable.
- Ignore accidental double taps within a few seconds and say so.
- Each entry stores its number that day (#1, #2, ...). Undo button.

## Training screen
- Start from a routine or a free session.
- Per exercise: big +/- stepper for reps (or seconds), "repeat last
  set" button, optional weight and note.
- Show today's sets ("12 10 8"), last session's sets, and time since
  the last set (rest timer).
- Add any exercise mid-session. Finish shows a summary of sets and
  total reps per exercise.

## Log screen
- Newest first, grouped by day. Tap an entry to see details, edit
  amount or note, or delete (with undo).

## Stats screen
- Events per day and per week, sets and reps per exercise per week,
  as simple charts.

## Log record fields
id, ts (ISO 8601 with timezone), date, time, kind ("event", "set",
"session_start", "session_end", "event_start", "event_end"), item_id, item_name, nth_today,
session_id, set_no, reps, seconds, weight, work_sec, rest_sec, intensity,
duration_min, choice, amount, unit, count, bp_sys, bp_dia, pulse, measures,
answers, mood, note
(work_sec / rest_sec on training sets: how long the set took, and the rest
before it — from the end of the previous set to "Start set".)
("measures" = { measure_id: number } for a button's own number fields;
CSV turns it into one column per id, named m_<id>.)
("mood" = the answer to "How do you feel?", 1 = awful … 5 = great.)
("answers" = { list_id: "answer" | ["answer", …] } for a button's
pick-lists — the answers' names, so the log reads on its own; CSV turns
it into one column per list, named a_<id>, several answers joined "; ".)

## Configurable event buttons (added after step 1)
Each event's "ask" list picks what the quick sheet asks after a tap,
in that order: "intensity" (1-10), "duration_min", "choice" (pick from
the event's "choices" list, e.g. which medicine; "Other…" adds a new
one to the list), "amount" (one-tap values from
"amount": {"unit": "mg", "values": [200, 400]}, or type any number),
"count" (how many at once, 1-10; the button's daily total adds these
up), "bp" (blood pressure + pulse, see below), "measures" (the
button's own number fields from "measures": [{"id": "weight", "name":
"Weight", "unit": "kg"}]; ids never change once created), "lists" (the
button's own pick-lists, see "Pick-lists" in the project notes), "price"
(a visit's price from the days since the last one; see "Price plans" in
the project notes), "note".
If only one question is asked, one tap on the answer saves (for "lists":
only a single one-answer list).
"goal": how many a day (1-1000, e.g. 8 glasses of water): the tile shows
"3/8" and a bar, ✓ once reached.
Blood pressure ("ask": ["bp"], combinable only with "measures" and
"note"; measures are asked once, with reading 1, and shown/exported for
every reading of the series; tapping again within 30 min offers — ticked by
default — to continue that series; in the Log a reading can be joined into
another series of the same button within a day, which renumbers set_no
and nth_today): one tap
starts a SERIES of readings (measure, rest, measure again — numbers
settle as you relax). Each reading is its own log entry with its own
time; all share session_id = the first entry's id, and set_no is the
reading number (1, 2, 3...). A rest timer shows time since the last
reading. The button's daily count counts a series once. All of this is editable in Settings → Buttons (tap a button / + Add a button).
Start/finish buttons ("span": true, not combinable with "bp"): first tap
logs kind "event_start" (asks the button's questions), button shows
"running 1 d 4 h"; next tap opens a sheet with "Finish now" (two taps on
purpose) which logs "event_end" with session_id = start id and
duration_min. The running start is worked out from the log (a start
with no end). Editing either time recalculates the end's duration_min.
Example:
  { "id": "medicine", "name": "Medicine", "ask": ["choice", "amount"],
    "choices": ["Paracetamol", "Ibuprofen"],
    "amount": { "unit": "mg", "values": [200, 400, 500, 1000] } }

## How to work with me
- I'm a beginner and I work from my phone. Explain every step simply.
- Build in steps: 1) events + config + log + export, hosted free on
  GitHub Pages so I can install and test it on my phone,
  2) training, 3) log edit/delete, 4) stats and config editor,
  5) build an APK with Capacitor and the Filesystem storage, using a
  GitHub Actions workflow so the APK builds in the cloud and I can
  download it from GitHub without a computer.
- After each step, tell me exactly what to test on my phone.
- If something is unclear, ask me one question before building.

## Project notes (kept up to date by Claude)
- The app lives in `www/` (Capacitor's default webDir). GitHub Pages
  publishes `www/` via `.github/workflows/pages.yml` on every push to
  `main`. Live URL: https://avielmer.github.io/tracker/
- When changing any file in `www/`, bump `VERSION` in `www/sw.js`
  (and add new files to its `SHELL` list), otherwise phones keep
  serving the old cached copy.
- Step 3 done: Log screen → tap an entry → edit date, time, every
  value it has (or its button asks for) and the note, or Delete (with
  Undo in the toast). Moving an entry to another day renumbers only
  that entry's nth_today; other entries are never touched. Number fields
  must be above 0, except a set's weight: 0 (or empty) removes it (found
  by the user: 0 was refused, so a set done with 10 kg by mistake could
  only be "fixed" to +0.1 kg).
- Step 2 done (training): Training tab → routine or Free session.
  Open session = kv "open_session" in storage (routine, steps, current
  exercise, stepper drafts); every set is appended to the log at once,
  so closing the app loses nothing and a banner offers "continue".
  Records: session_start (session_id = its own id), set (item_id =
  exercise, set_no, reps|seconds, weight, note), session_end
  (duration_min). Stepper starts at: last set this session → first set
  of last session → routine goal → exercise "start" → 10 reps / 30 s.
  Reaching a routine goal jumps to the next unfinished exercise.
  Set flow (rewritten after user feedback): ▶ Start set stops the rest
  timer and starts the set; ✓ Done logs it (work_sec, rest_sec) and starts
  rest. Phase is saved in the session ("phase", "work", "rest_from"), so a
  set in progress survives closing the app. Same big button for Start and
  Done → taps within 1.2 s of each other are ignored. Rest goal (kv
  "tr_rest_goal", default 90 s) beeps once when reached. Sound (asked for
  as "the alarm is not loud enough — I'm not always near the phone when
  it's time to switch"): the 🔊 / 🔔 / 🔕 in the workout header opens a
  Sound sheet: Off / Normal / Loud / Very loud (kv "tr_sound" on/off, kv
  "tr_volume" normal|loud|max, default loud), "Test the alarm" (the
  end-of-rest alarm) and a tip that the beeps follow the phone's media
  volume. alerts.js: Normal = the old soft sine beeps (gain 0.3, fading);
  Loud = a square-like wave (odd harmonics) at 2–3 kHz, gain 0.95, held at
  full strength and longer; Very loud = Loud + the rest/end alarm and its
  vibration repeat 3× (2.4 s apart) and go/switch/pause play twice. hush()
  stops repeats: Start set, closing the sheet, Finish/Discard. STEP 5
  (APK): a native sound on the alarm stream could be louder still.
  Exercises in seconds: Start = 5 s "get ready" (3-2-1 ticks),
  countdown of the stepper's seconds, auto-logged with a beep.
  Circuits (type seconds + "parts"; asked for as "plank 30 s, legs up 30 s
  without stopping, a sound at every switch"): "parts": [{"name",
  "seconds"}], optional "rounds" (repeat the list, 1-50) and "pause"
  (seconds between parts, 0-600). One set runs everything in a row: a
  timeline of segments (work/pause) is planned at Start and saved in the
  session (work.segs); beeps: go, switch at each new part, a softer
  "pause" sound, 3-2-1 ticks before every change. Logged seconds = work
  actually done (pauses not counted; Done mid-circuit logs what was done),
  work_sec = whole time. Circuit editor (trainingEditor.js
  openCircuitEditor): "+ New circuit" in the workout's exercise picker,
  Settings → Exercises & routines, and the exercise editor's "Seconds" tip; "✎ Edit
  circuit" on the training card. Old format (parts = plain names) still
  works: every part uses the stepper's seconds; editing converts it.
  Choosing a circuit's exercises (asked for as "choose from existing
  exercises, timed first, then all the library; e.g. sit-ups, as many as
  I can in a set time"): the circuit editor keeps its state in a model
  and opens exercisePicker in "circuit" mode in the same sheet (timed
  exercises first — yours + library — then your reps exercises, then the
  library's; no circuits; several taps in a row, "✓ Done" goes back). A
  library pick is added to the config right away. A part stores "ex" (the
  exercise id). A part whose exercise is "reps" = "max reps": during it
  the timer says "As many as you can!", and after the circuit (also after
  "Log set without timer") a skippable sheet asks how many per part and
  round; each answer is its own set record of that exercise with reps AND
  seconds (= the time box), ts = when that part ended, session_id = the
  session. state.entries is re-sorted by ts after that (the whole app
  expects time order). fmtSet shows such a set as "25 (30s)".
  alerts.js: Web Audio beeps + vibration + screen wake lock during a
  session (timers can't beep with the screen off).
  Config: exercise "start"; routine steps may be "id" or
  {"id", "sets", "reps"}. Settings → Exercises & routines has editors for exercises and
  routines, plus "Add missing preset exercises & routines" (merges
  default_config.json by id, changes nothing existing).
  Changing a workout while it's open (asked for as "I can't take out an
  exercise I added; from a prefilled Full body session I want to take one
  out", and "in a preloaded session I couldn't add weight"):
  - "✕ Take out" at the top of the exercise card (training.js takeOut):
    drops it from the open session's steps only — the routine and the
    exercise list stay, sets already done stay in the log and the summary.
    Undo puts it back in its place; not shown during a running set; the
    card moves to the next exercise still to do.
  - "+ Add extra weight" on the card for an exercise without
    "allowWeight" (not circuits): sets allowWeight in the config, so the
    weight row is there from then on.
  - A routine goal with sets but no reps reads "goal 3 sets" (was "3 × ?").
  - The card's Today and Last time lines end with "· Total: 43" (reps, or
    "120s" when all are holds) once there are 2+ sets — asked for as "I
    want to see how much I did in total". training.js setsTotal() is the
    same sum the Finish summary uses.
  - "Remove this exercise" in the exercise and circuit editors
    (trainingEditor.js removable/wireRemove): only for one never done and
    not in the open workout (one with sets is hidden with the eye
    instead); it is taken out of the routines that name it too (they may
    only name existing exercises), and the confirm says which. Circuit
    parts pointing at it keep working (an unknown "ex" is ignored).
- Exercise library: `www/exercise_library.json` (~100 street-workout
  exercises, names in en/he/ru, categories, 2 circuits). Reference data
  only — copied into the config when picked (library circuits get
  {"name", "seconds": start} parts). `library.js` (match by id or
  by name in any language, so duplicates aren't offered; translate built-in
  names), `exercisePicker.js` (search own + library, or "Create" a new
  one; used by Training "+ Exercise" and Settings "From the library").
  Settings → Language & dates → "Use … names for built-in items" renames only
  items whose name is still a built-in name in some language (by id or by
  name), never names the user typed. Default config exercise names must
  equal the library names (checked when the library was built).
- "How I feel" (asked for as "a button that registers how I feel right
  now, and one that reminds me at the end of the day"): ask field "mood"
  = five faces 😫 😟 😐 🙂 😄, stored as record field "mood" 1–5 (CSV
  column "mood"; Log shows the face; edit checks 1–5; the button's "last"
  line shows today's last face). Default configs (en/he/ru) have
  "how_i_feel" (mood + note) and "how_was_my_day" (mood + note, remind
  21:00); "Add a button" offers the missing one(s) under Ready-made, one-tap
  "+" buttons (fixed ids).
- Reminders (asked for as "push notifications to remind of certain
  buttons or training"): config "remind": [{"time": "21:00", "days"?:
  ["mon", …]}] on events and routines (validated; days = sun…sat, none =
  every day). Editor rows (time + 7 day toggles) in the button and
  routine editors (`reminders.js`). A web app can't notify at a set time
  once closed (no server; Android stops background web apps), so the web
  version shows DUE reminders as cards at the top of the Events screen
  (latest reminder whose time has come today and that wasn't done since
  an hour before it; "Log now" = tapping the button, routines "▶ Start"
  start the workout, ✕ = not now for today, kept in kv
  "reminders_dismissed"). The screen refreshes every minute while open.
  STEP 5 (APK): schedule the same "remind" list as real notifications
  with @capacitor/local-notifications (repeating weekly per day), tapping
  one opens ?log=<id> / the training screen. Skip the Cycle tab's own
  buttons while that tab is off (see "Self-contained Cycle tab").
- Step 4, stats part done (asked for as "charts of readings, like weight
  and blood pressure"): Stats tab (`stats.js`, charts in `charts.js`, plain
  SVG, no library). Period row 7 d / 30 d / 3 m / 1 y (kv "stats_period");
  bars per day (7/30 d), per 7-day week ending today (3 m), per calendar
  month (1 y). One card per button with data, charts picked from its
  "ask": bp → upper+lower in one chart (each point = the LAST reading of a
  series, the calmest) + pulse in its own chart (never two y-scales);
  measures → a line each (with bp: one value per series); mood → average
  per bar slot, faces on the axis; intensity / duration → dots; amount →
  total per slot; count of times per slot unless the button is a reading
  (bp, mood, or only measures). Sections: Readings, Events, Training
  (workouts per slot, then reps — or seconds — per exercise; "max reps"
  sets count as reps). Data-viz rules (dataviz skill): colours = slots 1-3
  (#3987e5 blue, #d95926 orange, #199e70 aqua) validated on the card
  surface #1c1f26; 2px lines, ≥8px dots with a surface ring, ≤24px
  columns with rounded tops; whole-number ticks for whole-number data; a
  minimum y-span so small wobbles don't look dramatic; legend for 2+
  series, last value at the line end; tap/drag or arrow keys = crosshair
  readout (names via textContent); every card has a Table toggle. Private
  buttons show their displayLabel. The in-app JSON editor (other half of
  step 4) is covered for now by Import config + the AI paste box.
- Events screen shows "Recent": the last 5 events; ✕ deletes (toast
  Undo), tapping a row opens the same edit sheet as the Log
  (log.js exports openDetails / deleteWithUndo for this).
- Redesign (asked for as "a more slick design, more intuitive, less
  chaotic and more inviting — people who opened the app didn't get that the
  buttons are examples, and the settings could be more intuitive"):
  - Welcome (`welcome.js`), shown full screen with no header or tabs:
    1) hello + language + theme (🌙 Dark / 🌸 Girl pills; Girl the first
    time plays the bloom, see "Self-contained Cycle tab"), 2) "What do you
    want to keep track of?" — the starting buttons (config.js
    starterButtons() = default_config.<lang> events; private ones and the
    Cycle tab's own buttons never offered) with what each asks
    (eventEditor.js describeButton), nothing pre-picked, 3) how it works
    (+ install tip unless installed). Only the picked buttons are saved;
    built-in names follow the language picked in step 1
    (translateBuiltInNames). kv "welcome": 'pending' → 'done'. An install
    from before the welcome gets it only if nothing was logged and every
    button is a starting one (or the old "example_private").
  - Start over (Settings → Setup file) = kv 'restart': same welcome with
    "Cancel — keep my setup" on step 1; nothing changes until the last
    step, which also puts back the starting exercises and routines. Private
    buttons are ALWAYS kept (their real names are in the log; without the
    button the screen would show them), and so are the Cycle tab's own
    buttons (they belong to that tab). The old "Reset config to default"
    (config.js resetToDefault) is gone.
  - Default configs: no "example_private" any more; every starting button
    has a colour; order: how_i_feel, how_was_my_day, headache, panic,
    medicine, blood_pressure, water_bottle, coffee, drink_water, period,
    period_diary.
  - Settings = a menu; each part is its own page at #settings/<page>
    (buttons, training, reminders, language, data, ai, file; app.js
    currentRoute()). Header: ‹ back (history.back() after moving in the
    app, else #settings), the page title (settingsPageTitle), smaller
    title on such pages, ⓘ hidden there. List rows (.lrow): tap = edit,
    eye = hide/show (toast says so), "Reorder" swaps the eyes for grips.
    Drag to reorder (asked for as "a grip thing so I can grip and drag it":
    tapping ↑ again and again was slow and each step hard to see):
    `dragSort.js` dragSort(list, onMove) on Buttons, Exercises, Routines
    and Tabs. Hold the grip (⠿, 48px, touch-action none, pointer capture)
    and the row follows the finger, outlined. Once it covers half of a row,
    that row slides aside. Near the header / tab bar the page scrolls by
    itself, and the row flashes where it lands (.just-moved, applied after
    the page redraws). Keyboard: ↑ ↓ Home End on the grip. pointercancel =
    no move. Buttons: settings.js moveWithin keeps hidden and Cycle-tab
    buttons in their slots of config "events". The routine and circuit
    editors still use ↑.
    Settings → Buttons (asked for as "swipe left or right to get a button
    off your button list"): swipe a row sideways (settings.js wireSwipe,
    pointer events, touch-action pan-y; a mostly vertical move scrolls, a
    swipe never counts as a tap; let go past a third of the width) = a
    button never used is REMOVED, one with entries is HIDDEN (its charts
    and names stay); both with Undo. The row (.lrow.sw) slides its inner
    .lrow-slide over a strip (.swipe-bg, --swipe-remove / --swipe-hide).
    Hidden buttons fold into "Hidden (n)" under the list; ↑ ↓ move among
    the shown ones.
  - "Add a button" sheet (eventEditor.js openAddButtonSheet, from the
    Events "+" tile, the empty Events card and Settings → Buttons): "Make
    your own button" + Ready-made (starting buttons not there yet by id
    or by name). Button editor order: name, colour (a new button gets a
    colour no other button has), questions, More options (private,
    start/finish), reminders; "Remove this button" only for a button with
    no entries (one with entries is hidden instead, to keep its charts).
  - Reminders page lists every "remind" of buttons and routines and opens
    their editor; "Add a reminder" picks one and opens its editor with a
    new time row.
  - Events: today's date above the title (i18n longDate), the count bubble
    only from 1 up (no rows of zeros), "+ Add a button" as the last tile,
    a "No buttons yet" card with Add when there are none. Training start:
    "Tap a routine…" hint, ▶ on each routine, "Edit exercises & routines"
    → #settings/training.
  - Icons: `icons.js` icon(name, cls) = inline SVG line icons (stroke =
    text colour); class "flip" mirrors arrows in RTL. Use them for the
    app's own controls (tabs, header, lists, sheets); emoji stay only as
    content (mood faces, ⏰ in reminder texts).
  - CSS building blocks: --accent-soft; .lrow/.lrow-main/.lrow-text/
    .lrow-name/.lrow-sub/.lrow-end lists in a .card.list; .tile-ico
    (--c = colour); .seg (segmented choice); .pill; .page-hint;
    .list-head + .text-btn; .empty-card; .wl-* (welcome). Sheets have a
    grab bar and slide up; checkbox rows (.check) are 48px tall.
- Themes (asked for as "a theme that resembles the My Calendar period app,
  called girl theme"): `theme.js` THEMES = dark (the original) and girl
  (light, pink, watercolour blobs + flower sprays drawn as inline SVG in
  app.css — no images copied from that app). Settings → Theme
  (#settings/look) shows a small CSS preview of each. kv "ui_theme"; a
  copy goes to localStorage through storage.js readHint/writeHint and is
  applied at the top of app.js, so the saved theme is there before the
  first paint (no flash of dark). Girl sets [data-theme="girl"] on <html>,
  <meta theme-color> #fff4f7 and color-scheme light. ALL chrome colours
  are CSS variables in :root (--top-bg, --nav-bg, --toast-*, --tip-bg,
  --scrim, --shadow, --warn-bg, --session-*, --work-bg, --ready-bg,
  --on-accent, --on-ok, --swatch-ring, --tile-count*, --ch-grid,
  --ch-base…) — never hardcode a colour in a rule, add a variable and give
  it a value in both themes. Girl colours were contrast-checked: plum text
  #3a2130 14.6:1, muted #805a70 ≥5.1:1 on white/pink, white on the rose
  accent #cc356e 4.9:1, ok #1b7f52 5.0:1. Charts read grid/baseline/ring
  from those variables (charts.js ink()); the series colours stay the
  same — the dataviz validator passes them on white too (all ≥3:1).
  The bright flower spray sits in the header's corner (mirrored for RTL),
  a faint one low on the page background, so neither lies under text.
- Pick-lists and the period diary (asked for, with screenshots of My
  Calendar's "Today" page, as "add activities like those that include and
  look similar"): `lists.js`. Config "lists": [{"id", "name", "options",
  "multi"?}] on an event (ask "lists"); an option is "Name" or {"name",
  "icon"} (a short emoji, shown in a round badge on the pill). Validated
  in config.js: 1-20 lists, different ids, 1-40 options, no answer twice
  in a list (case-insensitive). Stored as record "answers" (names, not
  ids; renaming an option only affects new answers). A stored answer
  that's no longer an option still shows in the Log editor, so it's never
  lost silently; listDefs() also shows answers of a list since removed.
  - A button that asks lists gets a diary-like sheet (events.js
    openAskSheet): ✕ / title + "logged hh:mm · Undo" / ✓ at the top, a
    strip of the last 7 days (picking an earlier day moves the entry
    there, same time of day, nth_today counted within that day, entries
    re-sorted), then a card per list (pills), then measures and note.
  - Button editor: a list = name + answers as text ("🩸 Light, 🩸🩸
    Heavy": a first word that starts with a symbol is the icon,
    parseOptions) + "Several answers at once"; ids are kept, new ones via
    makeId. "Daily goal (optional)" under More options.
  - Stats: one bar list per list (HTML, SERIES[0] bars): how often each
    answer was picked in the period; one-answer lists keep their order,
    multi lists most frequent first. A button with lists is in "Events",
    not "Readings", even with measures.
  - Ready-made (default configs en/he/ru, after coffee): drink_water (goal
    8), period (span — start/finish), period_diary (lists flow, symptoms,
    feelings, energy, mucus, ovulation_test, pregnancy_test, breast_exam,
    intercourse; measures weight + temp; note). drink_water is offered in
    the welcome and under "Add a button" → Ready-made; period and
    period_diary are the Cycle tab's own buttons (default config "cycle")
    and are only added from that tab's setup card.
  - The AI prompt (ai.js) documents "lists" and "goal".
- Tabs (asked for as "the period should be a separate tab that you can just
  open, and the training tab can be removed, or the events tab too"):
  `tabs.js`. kv "ui_tabs" = the visible main tabs in order (events, cycle,
  training, log, stats); missing = automatic (Cycle only once config
  "cycle"."period" is a start/finish button). Cycle also needs the unlock
  (see "Self-contained Cycle tab"). Settings is always last. The
  first tab is where the app opens (app.js currentRoute falls back to it);
  a hidden tab still opens by link. Settings → Tabs (#settings/tabs): eye =
  show/hide (at least one stays), Reorder = ↑ ↓. Due reminder cards of the
  Cycle tab's own buttons show on the Cycle tab, not on Events; with Events
  hidden, the Cycle tab shows all of them (events.js wireReminders).
- Cycle tab (asked for as "projections to allow planning like going out,
  trying for a baby or safe sex, and the days that might be tricky — when
  fertile, more flirty"): `cycle.js` (screen) + `cycleCalc.js` (pure, no
  DOM — test it in node).
  - Config "cycle": {"period": id of a start/finish button, "diary": id
    (optional), "length" 20–45 (usual cycle, default 28), "periodLength"
    1–12 (default 5), "fertile" / "pms" (show them, default true)}.
    Validated; the ids are NOT cross-checked (removing a button must not
    break the setup — the tab then asks again). Default configs:
    {"period": "period", "diary": "period_diary"}. Cycle settings
    (#cycle/settings, cycleSettings.js) edits it; default values aren't
    written. Not in the AI prompt (mergeAnswer keeps it as it was).
  - Engine: periods = the period button's event_start/event_end. Cycle =
    mean of the last 6 gaps between starts that are 18–50 days (else the
    usual length); their min/max widen the fertile window. Period length =
    mean of the last 6 ended periods. Next = last start + average;
    ovulation = next − 14; fertile = ovulation −5…+1 (a finished cycle) or
    [start + min − 19, start + max − 13] (current and future ones); PMS =
    the 5 days before. Late: predictions restart from today; more than a
    whole cycle late = "stale" (no predictions, the tab says why). No end:
    "running" for under 14 days, else "forgot to end" (shown at the usual
    length; the card says how to end it). A gap outside 18–50 days gets no
    fertile or PMS guesses. Chance of pregnancy: high = ovulation and the 2
    days before, medium = the rest of the fertile window, else low; never
    shown while late.
  - Screen: status card (Period in N days / day N / late / none yet) with
    Period started|ended (logEvent / openFinishSheet; a forgotten open
    period gets an end first) and the diary button. Month calendar (week
    starts where the phone is: i18n weekStart(), Israel and US = Sunday):
    period = solid --cy-period with --cy-on-period number, expected =
    dashed ring, fertile = --cy-fertile tint, ovulation = ring, PMS =
    --cy-pms bar, dot = something logged, today = ring; legend. Tap a day:
    tags, phase note, that day's entries (tap → Log editor), "Add to
    <diary>" (logEvent opts.date logs it on that day), and period changes:
    started this day (new — with an end at the usual length if it's over,
    closing an older open period — or moving the start of the period the
    day is in / one starting ≤7 days later), ended this day (set or
    extend), remove; all with Undo (commit() then reloads the log).
    Coming up (next 3 periods + fertile windows, Intl formatRange dates),
    Your cycle (averages; regular if max − min ≤ 7), Your patterns
    (cycleCalc.patterns: in PMS / period / fertile days, what was logged at
    least twice and at least 1.5 times as often per day as on other days —
    pick-list answers, mood faces, other buttons by eventLabel — shown as
    "4 of 5 times"), Cycle settings, and the "not birth control" note.
  - Colours (dataviz validator, all pairs, both themes): dark #c2457a /
    #3987e5 / #c98500 on #1c1f26; girl #cc356e / #2a78d6 / #c98500 on
    white; white numbers on the period colour ≥ 4.7:1.
- Colour on the Cycle tab (asked for as "even in dark mode the period tab
  should be colorful"): app.js sets body[data-screen] to the screen
  shown, for screen-only looks. The status card takes its phase's colour
  (.cy-hero.ph-<phase>: period rose, after the period --cy-fresh green,
  fertile/ovulation blue, after ovulation and late --cy-calm violet, PMS
  amber) fading into violet; section titles get coloured icon tiles
  (.cy-h/.cy-hi); Coming up rows, Your cycle tiles and pattern blocks are
  tinted (--cy-tint); rose main buttons (--cy-btn) on the tab, its offer
  card and the day sheet; the active Cycle icon in the bar turns rose
  (--cy-nav). Dark theme only: a night sky behind the tab (fixed
  body::before glows + stars, body::after twinkling stars — still with
  reduced motion) and a moon in the header beside ⓘ (mirrored in RTL).
  Tints are variables per theme (--cy-mix, --cy-tint, --cy-fer-mix,
  --cy-exp-mix, --cy-sub, --cy-glow); contrast checked: body text ≥ 8.5:1
  and small text ≥ 4.6:1 on every tint (dark uses --cy-sub #c9cdd6 on the
  status card), white on the button gradient ≥ 5.2:1.
- Cute animations for the Cycle tab (asked for, after girls said the tab
  was too plain, as "smiley animal themes and interactive animations; since
  it might be heavy, a separate thing you download in the app so the app
  stays clean"): `www/fun/pack.js` = a self-contained ES module (no
  imports, ~25 KB), NOT in sw.js SHELL. `js/funpack.js` downloads it
  (fetch ./fun/pack.js; checked by importing it before keeping it), keeps
  the code in kv "fun_pack" {version, api, code, bytes, at} through
  storage.js and loads it from a Blob URL — so it works offline, survives
  app updates and isn't in backups. In the APK the same fetch reads the
  file from inside the app. PACK_VERSION (app) > stored version →
  Settings offers Update; another API → not used. kv "fun_prefs" {animal},
  kv "fun_offer" 'no' (after "Not now", and after Remove).
  - Pack API 1: ANIMALS, buddySvg(animal, mood), mountStage(el, {animal,
    mood, lines, start, label, reduceMotion}), decorateCalendar(el,
    {intro, reduceMotion}), celebrate(el). Moods: hello, period,
    follicular, fertile, ovulation, luteal, pms, late (cycle.js buddyMood
    = the phase shown). The pack only draws: its lines come from the app
    (i18n BUDDY_<mood>_1..3, translated like everything else).
  - Buddies (inline SVG drawn for the app): bunny, kitty, panda, fox, bear;
    face and props by mood (heart pillow + zz, sparkles, heart eyes +
    flower, star eyes + flower crown, tea cup, sad face + tear + rain
    cloud, "?", waving paw). The stage (.fun-stage) sits above the status
    card with the buddy peeking over it (.cy-hero.with-buddy pads the
    card): tap = jump + burst + next line; floating hearts/bubbles/treats
    to pop; a celebration after Period started/ended (only if the period
    entries really grew) and after the download. Calendar: flower on
    ovulation, paw on today, heart on an expected period's first day,
    pop-in when the tab opens or the month changes (not on the minute
    refresh), tap bounce. Only transform/opacity animations;
    prefers-reduced-motion = nothing moves. A broken pack never breaks the
    tab (loadFun → null, mountFun in try/catch).
  - Cycle tab: "Make it cute ✨" card (Download / Not now). Cycle settings
    → Cute animations: Download, buddy picker, Update, Remove.
- Self-contained Cycle tab (asked for as "a male user who opens the diary
  or period button by accident can't get rid of them; the cycle's settings
  should be contained in the tab, the cycle feature only available after
  using the girl theme, and the first switch to it an animation of flowers
  that turns the dark screen into beautiful colours"):
  - Lock (tabs.js): no Cycle tab, no Cycle row in Settings → Tabs, and no
    period button offered anywhere until kv "cycle_unlocked" is true. Set
    by the first switch to the Girl theme (bloom.js); on start
    (initCycleLock, after the log loads) also by the Girl theme being on
    or by entries of the tab's buttons — people who already used the tab
    keep it. Only "yes" is stored. Nothing else is locked: a hidden tab's
    entries stay in the Log and exports.
  - Owned buttons = the ids in config "cycle" (period, diary; tabs.js
    ownedIds). They are NOT on the Events screen, in Settings → Buttons (a
    note says where they went), in Ready-made/the welcome (starterButtons
    drops the default config's cycle ids) or among Events' reminder cards;
    Stats and Settings → Reminders show them only while the Cycle tab is
    on. They're edited in Cycle settings → "This tab's buttons". The setup
    card only suggests the ready-made Period button (by its default id) or
    adds the ready-made pair — never another start/finish button, because
    the tab takes over the button it uses (Cycle settings can still pick
    one).
  - Cycle settings is a page of the tab: route #cycle/settings (app.js
    SCREENS.cycle.pages; back → #cycle; the minute refresh skips sub
    pages), linked at the bottom of the tab and of its setup card; there is
    no Cycle page in the Settings menu any more. It holds the lengths,
    fertile/PMS toggles, the tab's buttons, the period/diary pickers, Cute
    animations and "Turn off the Cycle tab": hides the tab (tabs.js
    showTab) and removes its never-used buttons; used ones stay, out of
    sight (config "cycle" is kept); Undo puts everything back.
  - Bloom (bloom.js playBloom, once: kv "girl_bloom" 'done'): on the first
    switch to Girl (Settings → Theme, or the welcome's theme pills) a
    .bloom overlay = a hole (.bloom-hole, box-shadow 200vmax of
    --bloom-from = the dark background) grows from the middle and shows
    the app underneath, already in the Girl theme; 16 flowers open as the
    colour reaches them (delay by distance from the centre), petals fall,
    then a card: "Show me the Cycle tab" (the welcome says "Turn on the
    Cycle tab" and stays put) or "Later". A tap skips to the end; reduced
    motion = no movement. The unlock happens when it opens, whatever is
    answered.
- About screen (`about.js`, route #about, not a tab — the header ⓘ on the
  main screens and the last row of the Settings menu open it): what the app is, privacy,
  backup, install, how to use, language, "not medical advice" + Israeli
  help lines (ERAN 1201, MDA 101), the GitHub link, "Share this app"
  (navigator.share, else copy the link). The version shown is read from
  the service worker's cache name (tracker-vN), so it's never stale. The
  code is described as public, not "open source": the repo has no
  LICENSE (the user's call). README.md is written for the people the app
  is shared with (privacy, install, AI helper, he/ru sections) — keep it
  in step with features.
- AI helper (`ai.js`, Settings → "Change with AI", and Language & dates →
  "Add a language with AI"). Asked for as "a prompt for any capable AI that edits
  the setup file and translates it, so the app is in any language".
  - Setup prompt = format rules + the current config WITHOUT private
    events (privacy) and without "language". On paste, private events
    missing from the answer are put back at their old positions.
  - Translation prompt = every DICT key with its English (ALL_CAPS keys
    give their "en" text) + "lib:<id>" / "cat:<id>" library names; it
    asks for {"language": {code, name, dir, texts}}. "Copy a prompt for
    the missing texts" sends only what's still untranslated; pasting the
    same language code again ADDS texts.
  - Pasting: the JSON is taken from a ```json block or the outermost {…}
    (a retry drops trailing commas); a cut-off translation still yields
    every complete "key": "text" pair. The merged config is validated,
    a summary of what changes is shown, Save has Undo, and a new language
    is switched to. "Save as a file to share" / "Open a language file".
- Added language: config "language" = {code, name, dir, texts}
  (validated in config.js). i18n.js setLanguagePack() is called on every
  config load; languages() = built-ins + the added one; t() prefers its
  texts for its code (it can also improve he/ru). Its texts come from
  outside, so cleanPack() drops a text whose {placeholders} differ from
  the English, strips < >, and turns " into “ ” (many t() results go into
  innerHTML/attributes unescaped). libName/catName use "lib:"/"cat:"
  texts; "Use … names for built-in items" in an added language only uses
  names it really has (never English). The translation also carries
  "def:events:<id>" / "def:routines:<id>" (starting buttons/routines) so
  those get renamed too.
  Bug found by the user (Arabic): after "Use العربية names", going back to
  English and "Use English names" left the exercises in Arabic, and
  removing the language too. Fixed: translateBuiltInNames counts the added
  language's names (lib:/def:) as built-in names whatever the target, so
  they are renamed back; "Remove <language>" first renames built-in items
  back to the language the app returns to (once the pack is gone its
  names can't be told from typed ones); circuit parts named after a
  built-in exercise follow it. Routine lines on the Training start screen
  wrap each "name sets×reps" in <bdi>, so names in another script (Arabic
  in an English UI, English in Hebrew) don't scramble the order.
- UI languages: English, Hebrew (RTL), Russian. `www/js/i18n.js`:
  t('English text {var}', {var}) — the English text is the key, so a
  missing translation just shows English. New UI text MUST go through
  t() with he/ru added to DICT. Language: phone language on first run,
  then Settings → Language & dates (kv "ui_lang"). Hebrew sets dir="rtl"; CSS
  uses logical properties (inline-start/end, text-align: start) — keep
  it that way. Names typed by the user are never translated. Starting
  config per language: default_config.json / .he.json / .ru.json (same
  ids). Config validation errors stay English (they name JSON keys).
  Settings → Language & dates → Layout: Automatic (Hebrew mirrors) / Left → right /
  Right → left (kv "ui_dir"). The language choices (there and on the
  welcome) and the Layout choices are always in the same left-to-right
  order (dir="ltr" on the row, dir="auto" on each name). Found by the
  user: after picking Hebrew the row mirrored and English had moved.
  When the layout direction differs from the language's, <html> gets
  class "bidi-plain" so each text picks its own direction
  (unicode-bidi: plaintext) while the layout stays put.
- Dates (found by the user: "in Israel it's dd/mm/yyyy", the English UI
  showed US dates and the Log editor's native date box said 10/21/2026):
  dates follow WHERE the phone is, judged by its time zone (many phones
  outside the US run "English (United States)"): month first only for
  English in a US time zone. i18n.js: dateLocale() (en-GB vs en-US for
  English, else the language), numericDate() (21/10/2026; ru 21.10.2026),
  Settings → Language & dates → Dates: Automatic (shows what it picked) /
  31/12/2026 / 12/31/2026 (kv "date_order"). Times are 24-hour everywhere
  (hourCycle h23 in Intl). Native date/time boxes write the PHONE's format,
  so they're pickerField()s (util.js): our text underneath, the native
  input invisible on top (a tap still opens the phone's picker) — used in
  the Log editor and reminder rows. Wire them on an element redrawn with
  its sheet, never the persistent sheet body.
- Other calendars and the moon (asked for as "add the Hebrew calendar in
  Hebrew and an option to also see the Muslim calendar … the Arabic below
  it", then "add moon phase also"): `calendars.js` + `moon.js` (pure, no
  DOM — test it in node). Lines under today's date in the header of Events
  and Cycle (#cal-lines, each in a <bdi lang> so it keeps its own
  direction) and in the Cycle day sheet, and a preview in Settings →
  Language & dates → Calendars:
  - Hebrew date: kv "cal_hebrew" off / he / en; not set = he for phones in
    Israel or the Hebrew app. "יום ו׳ י״ט בחשוון התשפ״ז": Intl he-u-ca-hebrew
    gives digits, so hebrewNumeral() writes the letters (15 = ט״ו, 16 =
    ט״ז; year = ה + the last three digits).
  - Muslim date: kv "cal_hijri" off / en / ar (default off), Umm al-Qura
    (Intl …-u-ca-islamic-umalqura): "19 Jumada I 1448 AH", Arabic with the
    weekday.
  - Moon: kv "cal_moon" off / on (default off): "🌖 Waning gibbous · 77%"
    (lit at midday) in the app's language. moon.js elongation() = Meeus
    eq. 48.4 (checked against eclipses: within ~25 min); a main phase
    (new, first quarter, full, last quarter) is named on the one local day
    it happens, other days get the shape in between.
  - Days are midnight to midnight (they really begin at sunset; the hint
    says so). Header order: date, Hebrew, Muslim, moon.
- Price plans (asked for as "a barber: normally 50 ₪ a month; going again
  sooner = less work so I pay less, later = more hair so I pay more", then
  "make all of them plans so I can check each one"): ask "price" +
  config "price": {"unit", "base", "days" (usual gap 1-365), "plan":
  growth|proportional|capped|steps, optional "fixed" (default base/2),
  "min" (base×0.3), "max" (base×1.5), "steps" [{"from", "price"}]
  (default 0/⅓/⅔/7⁄6 of days at 0.6/0.8/1/1.2×base)}. `pricing.js` is pure
  (test in node). growth = fixed + (base−fixed)×days/usual, ≤ max;
  proportional = base×days/usual, ≥ min; capped = growth but ≤ base;
  steps = last step reached. Gap = calendar days since the button's
  previous entry (first ever = the usual gap). The sheet lists ALL plans
  (yours first, "your plan" pill) with their price; tap = record
  "amount" + "unit" (same fields as "amount", so Log edit, Stats totals,
  CSV just work); "Other…" types it. Not with "amount" (validated). The
  button editor has unit/base/days, plan radios, "Fine-tune the plans"
  (empty = derived) and a live table of each plan at 7/14/usual/45/60
  days. Ready-made "haircut" (50 ₪ / 30 days, growth) in en/he/ru.
- Event buttons can have "color": "#rrggbb" (validated; editor offers
  10 swatches in config.js COLORS). Missing color = plain gray button.
- ts includes milliseconds (…T15:03:05.123+03:00) so entries made in
  the same second sort correctly.
- `.gitignore` blocks exported logs/backups so personal data can't be
  committed by accident.
- Reference: `reference/watch_drift.py` (Termux/curses app) and
  `reference/watchdrift-android/` (its native Kotlin/Compose port, from
  WatchDrift-android.zip). Removed from the port because they were my
  personal data: `app/src/test/resources/watch_drift.json` (real
  readings), `reference.json` (derived from it) and
  `app/src/main/assets/watch_profiles.json` (my watches). So its
  StatsTest no longer runs — it's reference code only, not built.
  There were no keystores or passwords in it.

### Lessons from the reference apps (for storage and the APK, step 5)
- DON'T copy `watch_drift.py`'s `save_data()`: it rewrites the whole
  file in place (a crash mid-write loses everything), and `load_data()`
  returns an EMPTY dataset on a parse error, so the next save wipes the
  log. Never treat an unreadable log as empty.
- DO copy the Android port's `data/DataStore.kt` pattern for the
  Capacitor Filesystem storage: write to `.tmp`, keep a `.bak` of the
  last good file, then rename; on load, fall back to `.bak` if the main
  file is missing or broken. For `tracker_log.jsonl` prefer appending
  one line per entry; skip (and report) unreadable lines instead of
  failing the whole file. Rewrite the whole file (tmp + rename) only
  for explicit edit/delete.
- Import = merge by id, existing entry wins (DataStore.merge). The web
  app already does this.
- Config live-reload: `load_profiles()` re-reads only when the file's
  mtime changes, and a malformed file never stops the app. Ours goes
  further and keeps the last good config.
- `res/xml/backup_rules.xml` + `data_extraction_rules.xml`: include the
  data files in Android auto-backup. Worth adding to the Capacitor
  android project.
- The port has NO signing config. For a downloadable APK from GitHub
  Actions, a debug-signed APK is enough to install on my phone; if a
  release keystore is ever made, keep it in GitHub Secrets, never in
  the repo.
- The port targets compileSdk 34, minSdk 26, Java 17 — a sane baseline
  for the Capacitor android project too.
