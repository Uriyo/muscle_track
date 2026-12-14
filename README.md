# Muscle Track

A gym tracker built for logging fast: one tap per set, weekly sets per muscle that add up on their own, a body
heat map, weight tracking, a weekly summary with an AI coach, gamification, and voice logging.
Vite + React + TypeScript, installable as a PWA. Local-first: the phone keeps its own copy (IndexedDB) and syncs to
Supabase in the background when you're signed in.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173 (plus a Network URL for a phone on the same Wi-Fi)
npm test           # unit tests + sync engine tests
npm run build      # production build in dist/, with service worker and icons
npm run preview    # serve the build at http://localhost:4173
```

Install to the home screen, offline use, keeping the screen on and rest notifications all need HTTPS. Over plain
`http://<your-ip>:5173` logging works, but those features stay off. Host `dist/` on any static HTTPS host.

## Environment

Copy `.env.example` to `.env`:

| Variable | Used by | Notes |
| --- | --- | --- |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | the app | Publishable key only: it ships in the bundle. Without them the app runs on-device only. |
| `DB_PASS` | `supabase db push` | Never in the app. |
| `GEMINI_KEY` | the `coach` Edge Function | Set as a Supabase secret; never in the app. |
| `VITE_VAPID_PUBLIC_KEY` | the app (optional) | Push public key. The current one is built in (`src/lib/push.ts`); set this only if you make new keys. |
| `VITE_SITE_URL` | the build (optional) | The site's public address, e.g. `https://gymlog.app`, for link previews, the canonical link and the sitemap. On Vercel it's filled in from the production domain, so set it only for a custom domain. |

### Search and link previews

`index.html` has the title, meta description, link-preview tags (Open Graph and X cards), and `WebApplication`
structured data. The preview image is `public/og-image.jpg` (1200 × 630). The build (`seo` plugin in
`vite.config.ts`) makes those links absolute using `VITE_SITE_URL`, or Vercel's `VERCEL_PROJECT_PRODUCTION_URL`
(Vercel provides it when "Automatically expose System Environment Variables" is on, the default). It also writes
`robots.txt` and, when the address is known, `sitemap.xml`. Local builds keep relative links. The app uses hash
routes, so there's one page to index and every screen shares the same preview. Sites cache previews: after changing
the image, re-scrape with LinkedIn's Post Inspector or Facebook's Sharing Debugger.

## Supabase

- **Schema**: `supabase/migrations/`. Tables `workouts`, `sets`, `custom_exercises`, `body_weights`, `routines`, `cardio_sessions`, `meals`
  (your plan's days, once you change it) and `ai_calls`, each with row-level security so a user only ever sees their
  own rows. The Feed's tables (see Feed below) are shared on purpose and have their own rules.
  Anonymous access is refused. Deletes are soft (`deleted = true`) so other devices learn about them; `updated_at` is
  set by the server and is the pull cursor. Apply with `supabase link --project-ref <ref>` once, then
  `SUPABASE_DB_PASSWORD=<DB_PASS> supabase db push --linked` (goes through the IPv4 pooler; the direct
  `db.<ref>.supabase.co` address is IPv6-only).
- **Sync** (`src/lib/sync.ts`): every local write marks its row unsynced (or records a delete) and schedules a sync.
  A sync uploads unsynced rows, then downloads anything changed since the last pull. Rows with unsent local changes
  aren't overwritten. The first account to sign in on a device adopts the data already there; a different account
  replaces it. Tested against an in-memory Supabase stand-in in `src/lib/sync.test.ts`.
- **Google sign-in**: the app uses Supabase OAuth with PKCE (`?code=` in the query string, which the hash router
  leaves alone). Turn it on once by following **[docs/google-sign-in.md](docs/google-sign-in.md)**: make a Web OAuth
  client in Google Cloud whose redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`, paste its ID and
  secret into Supabase, and list the app's addresses under Supabase's Redirect URLs.
- **AI coach** (`supabase/functions/coach`, deployed): Gemini runs here so the key never reaches the app. Signed-in users only,
  60 calls a day each (rows in `ai_calls` can't be deleted, so the limit holds). Model `gemini-3.5-flash-lite` by
  default (`GEMINI_MODEL` to change). Deploy:
  ```bash
  supabase login
  supabase secrets set --project-ref <ref> GEMINI_KEY=...
  supabase functions deploy coach --project-ref <ref>
  ```

- **Push notifications** (`supabase/functions/push`, deployed): Web Push with VAPID keys, so notifications reach
  the phone even when the app is closed. Phones that turn it on (Account → Notifications) are saved in
  `push_subscriptions`; your choices in `reminder_settings`. A database schedule (pg_cron) calls the function every
  5 minutes for reminders (training days at your time, a Saturday nudge if you're short of 3 workouts, an optional
  weigh-in, Wrapped on the 1st) and every 5 seconds for booked rest alerts (`scheduled_pushes`): when a rest starts
  the app books its end with the server, and cancels it if it shows the alert itself, so you get exactly one,
  even if Android froze or closed the app. Pushes are encrypted for the phone; the push service can't read them.
  Set-up for a new project:
  ```bash
  # once: make keys (VAPID_KEYS = {"publicKey": JWK, "privateKey": JWK}, P-256) and a random PUSH_CRON_SECRET
  supabase secrets set --project-ref <ref> VAPID_KEYS='…' PUSH_CRON_SECRET=…
  supabase functions deploy push --project-ref <ref>
  SUPABASE_DB_PASSWORD=<DB_PASS> supabase db push --linked
  # then in the SQL editor, so the schedule can call the function:
  #   select vault.create_secret('https://<ref>.supabase.co/functions/v1/push', 'push_function_url');
  #   select vault.create_secret('<PUSH_CRON_SECRET>', 'push_cron_secret');
  ```
  Put the public key (base64url of the raw P-256 point) in `VITE_VAPID_PUBLIC_KEY` if it differs from the built-in one.

## What's in the app

- **Your split (Library → Plan)**: the days you train, in the order they rotate. It starts as a four-day plan (Push,
  Pull, Legs, Upper) with sets × reps targets, e.g. bench press 4 × 6–8, and "or" choices (pull-ups or lat pulldown,
  dips or close-grip bench) you can swap between during the workout. Make it your own:
  - add a day (up to 10), name or rename it, move days earlier or later, delete days;
  - in each day, add, remove and reorder exercises and set sets and reps; template days can "Put back the original
    exercises";
  - or start from a template: Push/Pull/Legs/Upper, Push/Pull/Legs, Upper/Lower, Full body (3 days), Bro split
    (5 days) or from scratch (`src/data/plans.ts`).
  Home's tiles, "Up next" and the workout reminder follow your plan: the day after the last one you finished. Each
  workout keeps the name its day had, so history reads right after a rename. Every day gets its own cover colour and
  shows its signature lift. During a workout each card shows its target and counts sets against it (2/4), and the
  first time you do an exercise it starts at the top of the range. Nothing is stored until you change the plan; then
  every day is stored with its name and position (`routines` table; `supabase/functions/_shared/plan.ts`).
- **Home** (Spotify-style): quick-start tiles, an "Up next" routine with a round start button, today's weigh-in,
  level and weekly streak, weekly quests, the body glance, badges and recent workouts. A now-playing bar follows you
  around while a workout is in progress (current exercise and rest countdown).
- **Logging**: each exercise is pre-filled from last time; the big yellow button logs it. Steppers or tap-to-type to
  change it. Tap a set to edit, long-press to flip warm-up. Rest timer starts by itself. A toast marks new personal
  bests (estimated 1-rep max, or reps/seconds for bodyweight and holds).
- **Log from the notification**: when a rest ends with the app in the background, the "Rest over" notification
  offers the next set ("Log 20 × 8"). Tapping it logs the set without opening the app and starts the next rest.
  The app plans that set when the rest starts (`src/lib/nextSet.ts`); the button is handled in `public/sw-notify.js`,
  which asks the open app to log it or, if the app isn't running, saves it straight to the on-device database (it
  uploads next time). The planned set's id is fixed in advance, so it can never be logged twice. No button once
  today's target sets are done.
- **Train what's pale**: tap a muscle on the Summary body map to see the exercises that train it, each with its form
  guide and an "Add to workout" button (starts a workout if none is running).
- **App shortcuts**: long-press the installed app's icon for Start workout (resumes, or starts the next day in your
  rotation), Log weight, Snap a meal and Your week.
- **Thumbnails**: every exercise shows a small picture of its own movement (its form-demo figure at a telling
  moment, working muscles in violet) in the Library, the exercise picker, routines, workout cards and the body map's
  exercise list. Training days' covers show their signature lift in white (Push: bench press, Pull: pull-up, Legs:
  squat, Upper: incline press). Drawn by the app, so they work offline and follow the theme.
- **How to do it**: every built-in exercise has a dropdown with a looping figure showing good form (no videos: it's
  drawn in the app, works offline, and follows the theme). The working muscles are lit in violet, a caption says what
  each half of the rep should feel like, and three cues cover setup, the movement and the usual mistake. It opens by
  itself the first time you do an exercise, and from any exercise in the Library. Poses live in `src/data/demos.ts`;
  `src/lib/pose.ts` solves elbows and knees so bar paths stay straight and planted feet stay put. While running
  `npm run dev`, `#/dev/demos` shows every demo's start and end pose side by side.
- **Voice**: the mic button listens ("bench 80 for 8", "3 sets of 10 at 22.5 on incline", "warm up 40 for 10",
  "same again", "body weight 72.4"). Common phrasings are parsed on the phone (`src/lib/voice.ts`); anything else
  goes to the AI coach when signed in. Every voice action can be undone. You can also type commands in the sheet.
  Chrome's speech recognition may send audio to Google; newer Chrome versions can recognise on the device, and the
  app asks for that when it's available.
- **Summary**: Wrapped-style story cards for the week (workouts, volume, top muscles, personal bests, XP), "What
  stood out" (the week's top insights, below), a link to Your records, a coach review from Gemini (headline, what
  went well, what to change, one focus), 8-week charts of sets, volume and workouts, a strength trend per exercise,
  and the body heat map with sets per muscle. `#/summary?week=2026-12-07` opens a given week.
- **Insights** (`src/lib/insights.ts`): worked out on the phone from your whole log, so they work offline and nothing
  extra leaves the device. Each check returns a finding with a score; a report shows the best three (one per kind,
  a win among them when there is one, and last week's headliners pushed down), with the rest behind "more":
  - progress: new bests, your fastest-rising lift (estimated one-rep max over 8 weeks), and big compound lifts that
    haven't gone up in 4+ weeks (accessories at one weight are left alone)
  - balance: push against pull and quads against hamstrings over 4 weeks; muscles with no sets in 3 weeks
  - habits: rest between sets (from when each set was logged; a tip under 100 s on big lifts), session length,
    when you train, light or record weeks, streaks, round-number milestones (workout 100, 50 tonnes)
  - body and food: weight trend per week (a tip when it drops faster than 1% a week), losing weight while lifts go
    up, protein days on target and rest days against training days
  - cardio and yoga: active minutes against WHO's 150 a week (vigorous minutes count double; only if you log
    cardio), running pace, record yoga weeks.
  The AI coach gets the week's top findings with its numbers and is told to build on them, so its review can't
  contradict them or make up numbers.
- **Your records** (`#/records`, `src/lib/records.ts`): lifetime totals, your best set on every exercise (most-trained
  first, with an estimated max), biggest week, best month, longest streak, heaviest and longest sessions, longest and
  fastest runs, most cardio and yoga in a week.
- **Weekly review notification**: Monday at 9:00 (your time), "4 workouts and 62 sets last week. Tap to see what stood
  out", opening last week in Summary. Account → Notifications → Weekly review (`reminder_settings.weekly_on`).
- **Did you know?**: 99 sourced fitness and health facts (`src/data/facts.ts`: WHO, NHS, CDC, ACSM, ISSN, AASM,
  Cochrane and major journals; no medical advice). A different one shows on the splash while the app opens (written
  into `index.html` at build time, so it shows before the app's code loads), then stays on Home as a line you can
  hide. Waits that last over half a second (a meal photo being estimated, the feed loading) show one too, sometimes a
  fact about your own training ("You've lifted 133 tonnes since November…", `src/lib/personalFacts.ts`). A shuffle
  bag on the phone means no repeats until you've seen them all.
- **Monthly Wrapped** (`src/lib/wrapped.ts`, `src/screens/Wrapped.tsx`): a full-screen story of a month, Spotify
  Wrapped style. Tap right for the next slide, left to go back, hold to pause; slides move on by themselves. It covers
  workouts and days trained (with a calendar), total weight lifted ("about as heavy as 4 African elephants"), your top
  five exercises, the month's body heat map, personal bests, your biggest strength jump, your rhythm (favourite day,
  time of day, longest run), body weight change, XP and badges, and a training personality (The Record Breaker, Leg
  Day Loyalist, The Balanced Builder…). The last slide is a card you can share as a 1080 × 1920 image (the phone's
  share sheet, or saved as a PNG). Open any month from Summary → "Your months, wrapped"; in the first week of a month,
  Home offers last month's until you've watched it. Worked out on the device from your history. Each story also has
  a "What stood out" slide from the insight engine.
- **Year in review** (`#/wrapped/2026`, `yearWrapped` in `src/lib/wrapped.ts`): the same story for a whole year, with
  workouts month by month, your busiest month, the year's bests and insights, and a comparison with last year. The
  current year appears on the "Your months, wrapped" shelf from December, past years always; Home offers it from
  15 December to 15 January until you've watched it.
- **Gamification** (`src/lib/gamify.ts`), all derived from your history: XP (sets, workouts, personal bests,
  weigh-ins, quests, badges), levels, a weekly streak (3+ workouts a week), three weekly quests (train 3 times, hit
  all 11 muscles, and your least-trained part lately, e.g. "Rear delt: 4 sets"), and badges like Rear guard, Long
  head, Calf week and Ten tonnes.
- **Body** (tab): Weight, Food, Cardio and Yoga.
  - **Weight**: one-tap logging, 7-day average, change and kg-per-week trend, a chart with a tap readout, history.
  - **Food (protein)**: a daily target from your body weight (1.8 g per kg by default, adjustable), quick +10/+20/+30 g
    buttons, **Add food** (common protein foods with typical amounts per serving, e.g. whey scoop 24 g, egg 6 g, paneer
    100 g 18 g, soya chunks 50 g 26 g, dal, chana, curd; tap + for servings and it totals as you go; "Something else"
    for anything typed in, remembered on the phone for next time: `src/data/foods.ts`), and **Snap a meal**: the photo is shrunk on the phone (768 px JPEG) and sent through the
    `coach` Edge Function to Gemini, which lists the foods with protein and calories. You check and adjust it (or add a
    note like "two cups, extra chicken" and ask again) before it's saved. Only the numbers are kept; the photo isn't
    stored anywhere. Needs sign-in; counts towards the coach's daily limit. Last 7 days chart against the target.
  - **Cardio**: cardio (walk, run, cycle, row, elliptical, stairs, swim, hike, skipping, HIIT) and sports (badminton,
    cricket, football, tennis, table tennis, basketball, volleyball, yoga, dance), with minutes and, where it makes
    sense, distance and pace. Log it on its own or inside a workout ("Add cardio"); a workout with only cardio is kept.
    Shows up in this week's total, an 8-week chart (also on Summary) and Monthly Wrapped ("Beyond the weights").
  - **Yoga**: its own section for yoga & mobility (yoga, hatha, vinyasa, power yoga, yin, ashtanga, hot yoga,
    stretching, mobility, pilates, breathwork), counted separately from cardio everywhere: its weekly total and chart,
    a Yoga option on Summary's chart, Home's Today panel and Wrapped. Stored with cardio (`cardio_sessions`).
    "Follow a flow" opens Library → Yoga; sessions from a flow show its name.
  - **Home → Today**: protein so far with Snap a meal, and cardio and yoga this week.
- **Library**: workouts, your plan (training days) and 94 built-in exercises across chest, shoulders, back, arms, core
  and legs, each with an animated form guide and thumbnail (tap one to open it); create your own
  exercises with main and helper muscles.
- **Yoga** (Library → Yoga):
  - **49 poses** in seven groups (standing, balance, hands and knees, backbends, seated and hips, twists, rest), each
    with its English and Sanskrit name, an animated figure showing how to get into it, a usual hold, three cues,
    where you'll feel it and, for a few, a caution. Search by either name. One-sided poses are drawn on the right
    side and mirrored for the left. Data in `src/data/yoga.ts`, figures in `src/data/yogaDemos.ts` (development
    contact sheet: `#/dev/demos?set=yoga`).
  - **Flows**: Sun Salutation A and B, Morning wake-up, After leg day, Back relief, Core and balance, Wind down.
  - **Player**: a get-ready countdown, then each pose shown and timed (the figure moves from one pose into the next),
    with pause, back (restart, or the previous pose) and skip, a progress bar, the next pose, optional spoken pose
    names (on-device speech), and the screen kept on where the browser allows. Finishing saves a yoga session to
    Body → Yoga (with Undo); ending early after 30 s offers to save what you did.
  - **Your own flows**: start blank or from "Make my own version" of any flow; add poses (one-sided poses add
    both sides), change holds, reorder, remove, and choose what it's logged as. Stored on the phone and synced
    (`yoga_flows`, `supabase/migrations/20261211140000_yoga_flows.sql`, which also adds `title` to
    `cardio_sessions`).
- **Feed** (its own tab): an open community, Strava-style. Needs sign-in.
  - **Join**: pick a name and a unique @handle (and optionally show your Google photo). Anyone signed in can find you
    by name or handle (Feed → search) and see what you share, and only that.
  - **Share**: on a finished workout, "Share to feed" makes a post: an editable title ("Evening Push"), caption,
    optional photo, time, sets, volume, each exercise's best set, new personal bests, a mini body map of muscles worked,
    and cardio done in the workout. "Show weights and volume" can be switched off. The post is a copy of exactly what's
    shown in the preview; your other workouts, weight and food stay private. Photos are resized to 1080 px and
    re-encoded on the phone, which removes the location data cameras add.
  - **Photo posts**: the yellow + at the top of the Feed opens the camera or photo library; add a caption and post.
    No workout needed (progress pics, a new gym, a meal). Same rules as workout posts; the photo is resized and its
    location data removed on the phone. Photos show in a fixed frame in the feed (4:5, or 4:3 on workouts) and open
    full screen when tapped. Photo posts can have their caption edited.
  - **Following / Discover**: posts from people you follow (and yours), or from everyone, newest first.
  - **Props** (a fist bump) and **comments**; a post's page shows who gave props. You can delete comments on your own
    posts; edit your post's title and caption or delete it.
  - **Profiles**: posts, followers and following counts, Follow / Follow back.
  - **Streaks** (off until you turn them on): your weekly streak (weeks in a row with 3+ workouts, the same one as on
    Home) as a flame and number next to your name on your posts, in the people list, and as "Week streak" on your
    profile. The Feed asks once when you have a streak; Edit profile → Show my streak changes it any time. Only the
    number is shared: the app works it out on the phone and, after each sync, keeps your profile up to date (how
    many weeks, and the Monday of the latest week that counted). Others only see it while that week is this week or
    last week, so a lapsed streak disappears without the app being open. Turning it off clears it from the profile
    (`supabase/migrations/20261211120000_feed_streaks.sql`, `src/lib/streak.ts`, `src/lib/streakShare.ts`).
  - **Safety**: block (both ways: neither sees the other's posts, props or comments, follows end; your blocked list
    is in Edit profile), report a post or comment (hidden for you at once, for everyone after three reports), length
    limits, and caps of 20 posts, 60 comments and 100 follows an hour. Leave the feed deletes your profile, posts,
    photos, props and comments.
  - **Notifications**: props, comments and new followers arrive as push notifications (Account → Notifications →
    Feed to turn them off).
  - Rules live in the database (`supabase/migrations/20261210180000_feed.sql`): tables `profiles`, `follows`,
    `blocks`, `posts`, `props`, `comments`, `reports`, a private `post-photos` bucket (signed links, your own folder
    only), and `social_notices` (sent by the `push` function every 5 seconds).
  - **Demo content**: `npm run feed-demo` adds eight pretend people (bios start with "Demo account") with a week of
    workout posts, 10 photo posts, streaks (all but Meera show one), props, comments and follows;
    `npm run feed-demo -- --remove` deletes them and everything they posted, photos included. If the demo people are
    already there, it brings their streaks up to date (they lapse a week or two after they were set) and adds any
    photo posts they're missing, leaving the rest alone. Remove them before opening the feed to real people. Uses the
    logged-in Supabase CLI for the service key (`scripts/feed-demo.ts`). The photos are free Unsplash photos with
    no recognisable faces, scaled to 1080 px with their metadata removed (`scripts/feed-demo-photos`, credits in
    `CREDITS.md` there).
- **Account**: Google sign-in, sync status, dark or light theme.

## How sets are counted

Each working set counts **1** for its main muscle and **½** for helpers. Warm-ups don't count. Weekly target 10–20
sets per muscle. Status colours are bumper plates: red = 0, yellow = under target, green = on target, blue = over.
The body map compares each part with its share of its muscle's target (upper chest is on target at about 3.3
sets a week, quads at 10) and is shaded in one violet ramp, light to dark.

## Layout

```
src/data/        muscles, exercise library, plan and templates, body-map shapes, form demos
src/db.ts        IndexedDB schema (Dexie), with sync fields
src/lib/         pure logic (suggest, volume, heat, weight, summary, gamify, voice, pose) and data actions, sync, coach
src/hooks/       auth, rest timer, speech, toasts, live queries
src/components/  cards, charts, body map, covers, mini player, voice sheet
src/screens/     Home, Workout, Summary, Weight, Library, Account, Welcome, WorkoutDetail, NewExercise
supabase/        migrations, config, coach Edge Function (+ shared prompts)
```
