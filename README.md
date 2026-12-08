# Speech Analyzer: Your Public Speaking Coach

A growth-oriented public speaking coach. Warm up, pick a scenario, practice out loud, and get encouraging, actionable coaching that starts with what you did well and turns everything else into growth opportunities.

Design mockups for the dashboard, Practice Studio, and coaching report are in `docs/mockups/`.

## Coaching approach

The coach's instructions live in `lib/coach.ts` (`buildCoachPrompt`) and follow these principles:

- **The bottom line.** Every report leads with one sentence saying what the audience will actually remember, then an encouraging hook and an overall letter grade (A+ to D, with the 0-100 score underneath).
- **Letter grades with guidance.** Each practice is graded in four areas: clear message, confidence, pace and rhythm, and pauses. Every area gets a letter, one sentence on why, and one thing to try next; the report also says how many points it is to the next grade and the single change most likely to get there. The overall grade is worked out in `lib/grades.ts` (message 40%, the others 20% each), not by the AI, so it is consistent and explainable. There is no F: anything under 67 is a D. Grades are calibrated against a real person doing the situation well in everyday life (a strong interview answer, a clear team update), never against famous speakers, so an A is reachable without polish or stage presence. Pace is graded on whether a listener can follow it (the typical range is only a guide, and deliberate speed changes in either direction are rewarded); deliberate repetition of a key phrase and self-deprecating humor are treated as techniques, not weaknesses.
- **Expert breakdown.** Named strengths, vocal and pace notes (where to pause, breathe, slow down, or change volume), and structure and clarity fixes that quote the speaker's words and offer a simpler version they can save to their phrasebook.
- **One drill, practiced out loud.** Each report ends with one short exercise (30-120 seconds) the speaker can run on the spot with a timer. They can also record a try (up to 90 seconds) and get a quick check on just that skill: what went well and one thing for the next try, building on the previous tip. Tries stay on the page and aren't saved (`/api/drill-check`, with its own daily allowance of three times the coaching limit).
- **Follow-up questions.** After a report for a scenario with a natural listener (an interviewer, investor, manager, and so on), the speaker can ask for up to three follow-up questions based on what they said and answer each out loud. Each answer gets a short check: did it answer the question, what came through, one tip, and a stronger opening line. Questions are read aloud in a natural female or male voice the speaker picks (Gemini text-to-speech via `/api/speak`, voices in `lib/voices.ts`, its own allowance of ten times the coaching limit; if that voice isn't available, the browser's built-in voice is used). Questions use `/api/follow-up`: text questions on the draft allowance, answers on their own allowance of three times the coaching limit.
- **Direct about content, supportive of voice.** When the coach hears a stutter, blocks, cluttering, or involuntary repetition, it never lowers any grade and never tells the speaker to fix their fluency. For anyone whose timing is affected by how they speak (a stutter, blocks, cluttering, or speech-pattern help they asked for), pace and pauses can only raise the overall grade, never lower it. Long pauses to think, slower speech a listener can follow, accents, and a flat tone never count against anyone, and confidence is judged from what people say, not how expressive their voice is. It focuses on their ideas and conviction, the drill becomes breathing or tension release, and quotes of their words leave out the repetitions.
- **Proven methods, no name-dropping.** The coaching draws on well-known public speaking methods (structure and clarity, executive presence, vocal dynamics and pauses, plain bottom-line language, and energy and conviction) without naming or quoting the people behind them.
- **Fair and kind.** Accents and dialects are never penalized, and stigmatizing words and stock praise are banned.
- **Your preferences.** How much feedback, gentle or direct style, topics to skip (including speech patterns; skipping pace or pauses also leaves them out of the grade), whether to show grades ("Never" keeps the guidance and hides the letters), and extra exercises (`lib/preferences.ts`, page `/settings`).
- **Safety first.** If someone describes being unsafe, the coach puts their safety first and the app shows verified support resources instead of a grade.

## Light and dark mode

The app opens in dark mode. People can pick Dark, Light, or "Match my device" in Settings or with the button next to the app name; the choice is saved on that device. Dark mode is handled centrally in `tailwind.config.ts`: each color palette is a CSS variable that switches to its dark counterpart, so components need no `dark:` classes. Add `keep-light` to a colored card (such as a blue gradient) to keep its contents in the light palette.

Changes to the coach should be checked with the test library in `eval/` (see `eval/README.md`).

Built with Next.js 14 (App Router), TypeScript, Tailwind CSS, Lucide icons, and `@google/generative-ai`.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` with your Gemini API key (get one at https://aistudio.google.com/app/apikey):

   ```
   GEMINI_API_KEY=your_key_here
   ```

3. Run the dev server:

   ```bash
   npm run dev
   ```

   Open http://localhost:3000. Microphone recording requires a secure context, so use `localhost` or HTTPS.

## Accounts (optional)

Without Supabase keys the app runs guest-only: anyone can practice, and sessions are saved in the browser. Adding Supabase turns on email sign-up and sign-in, per-account session history, and daily analysis limits. Practice stays open to guests either way.

1. Create a free project at https://supabase.com.
2. In the project, open **SQL Editor**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Open **Project Settings -> API Keys** and copy the publishable key and the secret key. Copy the project URL from **Project Settings -> Data API**. Add them to `.env.local`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   SUPABASE_SECRET_KEY=sb_secret_...
   ```

4. Open **Authentication -> URL Configuration**. Set **Site URL** to `http://localhost:3000` (your real domain once deployed) and add `http://localhost:3000/**` under **Redirect URLs**.
5. Restart `npm run dev`.

Daily limits default to 3 coaching sessions per guest (per IP address, stored hashed) and 20 per signed-in user, per UTC day. Change them with `DAILY_LIMIT_GUEST` and `DAILY_LIMIT_USER`. Failed coaching requests are not counted.

Supabase's built-in email sender is meant for testing: it sends only a few emails per hour and only to members of your Supabase team, so test sign-up with your own email. Before launching to the public, add your own SMTP provider under **Authentication -> Emails -> SMTP Settings**.

## How it works

- **`/`** (Coach) is the dashboard: a daily warm-up and tip of the day (`lib/coaching-content.ts`), progress tiles, the scenario library, recent practice, and your next focus.
- **`/practice`** (Practice Studio) picks one of 11 scenarios in `lib/scenarios.ts` (each with a coach's game plan, common delivery expectations, and preloaded prompts) and a target prompt. It captures audio with `MediaRecorder` while a Web Audio `AnalyserNode` drives a live canvas waveform, or accepts an uploaded file. `/record` redirects here.
- The audio Blob is converted to Base64 with `FileReader.readAsDataURL()` and posted as JSON to **`/api/coach`** (no `FormData`). Audio is capped at 3 MB (`lib/audio-limits.ts`) so requests stay under Vercel's 4.5 MB body limit; recordings use 32 kbps Opus, which fits the 10-minute maximum.
- The coach route sends the audio as `inlineData` to `gemini-3.5-flash`, falling back to `gemini-3.6-flash` (override with `GEMINI_MODEL` and `GEMINI_FALLBACK_MODELS`), with `responseMimeType: "application/json"`. The response is normalized to a fixed schema (report version 4): `grades` (per area: `score`, `why`, `nextStep`), `toNextGrade`, `overallScore` (computed from the grades), `timingOnlyHelps`, `encouragingHook`, `bottomLine`, `expertBreakdown` (`strengths`, `vocalAndPace`, `structureAndClarity`), `coachingExercise`, `dysfluencyDetected`, and `transcriptSegments` (the transcript in short lines, joined into `transcript`), plus `metrics` and `safety`.
- Sessions are saved with a `uuidv4()` id and ISO timestamp, to the signed-in user's account (Supabase, protected by Row Level Security) or to `localStorage` for guests, and the user lands on the coaching report at **`/results/[id]`**. Sessions saved in earlier formats keep their original layouts.
- **Listen back.** The recording is kept only in the browser it was made in (IndexedDB, newest 50, `lib/recordings.ts`; never uploaded for storage, and it can be turned off or deleted in Settings). The report plays it with the transcript: tap a line to hear that moment, the line being spoken is highlighted, filler words are underlined, and lines the coach quoted are marked, with a "Hear it" button on each quote. Line times are measured from the recording itself (`lib/transcript.ts`): the app finds where the speaker talks and pauses, then matches each line to a real pause in order, by how much was said before it. The coach's own times aren't used, because in testing they were 0.5-5 seconds early and varied between runs; the measured times were typically within 0.03 seconds.
- **`/history`** (Progress) shows a month calendar of practice days, shaded by how many sessions happened each day, with a weekly-goal check for each week. Above it: this week against the goal, the week streak, and how practice feels. Below it: a score-over-time chart (scored sessions only) and the full session list. The date math lives in `lib/progress.ts` and is shared with the dashboard tiles. Signed-in users can move sessions saved on the device into their account.
- Optional extras in the Practice Studio: set an intention (the message to land and how to come across), **Write it first** (`/api/draft`) to shape a draft, and a calm-minute breathing warm-up.
- **`/topic-spin`** (Topic Spin) is a quick impromptu game: pick a kind of topic and 10, 15, or 30 seconds to think, spin for a surprise topic, then talk for about a minute (up to 90 seconds). Recording starts on its own when the thinking time ends. The check looks for a Point -> Example -> Point shape and gives one tip (`/api/topic-spin`, topics in `lib/interactive.ts`, its own allowance of three times the coaching limit).
- **Milestones** (`lib/milestones.ts`) are small badges for steady practice: first practice, 5/10/25/50 practices, trying three kinds of moments, follow-ups, Topic Spins, reaching the weekly goal, three weeks in a row, check-ins, and a first saved phrase. They only add up, never expire, and show on the Progress page with a short note when a new one is earned. They can be turned off in Settings. Drill tries, follow-up answers, and Topic Spins are logged to the `practice_activity` table (or the browser for guests) so they count; they don't appear in the calendar or weekly goal.
- **`/settings`** stores coaching preferences (including the weekly practice goal), **`/phrasebook`** stores saved phrasings, and each session can record "how did that feel?" for progress over time.
- **`/signup`**, **`/login`**, **`/forgot-password`**, and **`/reset-password`** handle accounts. Email links land on **`/auth/confirm`**.

## Safe development workflow

- Do new work on a branch. Pushing a branch to GitHub creates a Vercel **preview** deployment; only `main` updates the live site.
- Use a separate Supabase project for development. In Vercel, set the Supabase variables for the **Preview** environment to the development project and for **Production** to the live project, so previews never touch real users' data.
- `supabase/schema.sql` is safe to re-run. Run it on the development project first, then on the live project when the change ships.
- Run the coach test library (`eval/`) after changing the coaching instructions.

## Scripts

| Command         | Purpose                     |
| --------------- | --------------------------- |
| `npm run dev`   | Start the dev server        |
| `npm run build` | Production build            |
| `npm start`     | Serve the production build  |
| `npm run lint`  | Run ESLint                  |
