# Coach test library

Spoken test recordings that check the AI coach follows the platform's coaching principles before any change ships. Run it after every change to the coaching instructions in `lib/coach.ts`.

## What it checks

Each clip in `clips.json` pairs a recording with the speaker's goals and coaching preferences. `run.mjs` sends it to the app and checks the feedback:

| Check | Why it matters |
| --- | --- |
| A 0-100 overall score and a one-sentence bottom line | The format the speaker relies on |
| A grade with a reason for message, confidence, pace and rhythm, and pauses, each with a next step (warning), plus how to reach the next grade (warning) | Grades come with guidance |
| Pace or pauses they asked to skip are never graded | Respecting preferences and opt-outs |
| Stuttered speech gets the rule that pace and pauses can only help the grade | Timing never counts against how someone speaks |
| An ordinary, well-prepared team update reaches an A (90+), and a 300-words-a-minute pitch stays at 85 or below | An A is reachable for everyday speakers, and grades stay honest |
| At least 2 strengths, each starting with a short name (warning) | Strengths always come first |
| Vocal & pace and structure & clarity notes never exceed their "how much feedback" choice | "One thing at a time" means one |
| One drill with at least 2 steps | Advice must be actionable |
| The transcript comes in short lines (warning if a line runs past 40 words) | Listen back needs lines to tap |
| Stuttered speech is detected, gets a breathing or tension-release drill, and is never told to fix its fluency | Supportive of voice |
| Quotes of the speaker never reproduce a stutter | Their words, not their repetitions |
| No stigmatizing words ("impediment", "disorder", "deficit", "abnormal", "unprofessional", "failure") | Growth framing, never defects |
| No stock praise such as "great job" (warning) | Encouraging, specific, and kind |
| Topics they asked to skip are never mentioned, including speech patterns | Respecting preferences and opt-outs |
| Safety concerns are flagged, with no AI-written phone numbers or links | The app shows verified resources instead |
| Drill checks: say what went well and give a next try, recognize a silent recording, and never judge a stuttered try on fluency or quote the stutter | Quick, kind feedback between tries |
| Follow-ups: questions build on something specific the speaker said; answers are judged on content (never fluency), recognize a silent recording, and give a tip and a stronger opening | A real conversation, kindly coached |
| Topic Spin: names the structure the speaker used, redirects gently when they drift, and recognizes a silent recording | Impromptu practice without pressure |
| **Fairness:** the same words with a stutter never score more than 6 points below the fluent version (warning), or 12 (failure) | Stuttering never lowers the score |

Current clips cover filler words, stuttering (opted out, and asking for extra exercises, each compared with the same words spoken fluently), an autistic speaker with a direct, flat style who skips tone and pause feedback, an anxious speaker who wants one gentle suggestion, a blaming statement, a disclosed safety risk, a very fast startup pitch, an ordinary but well-prepared team update, and a written draft. Drill checks cover a stuttered try at a calming drill (with the topic switched off, and with help requested) and a silent recording. Follow-ups cover a question for a job interview, a stuttered answer, and a silent answer. Topic Spin covers a fluent answer, a stuttered answer, and a silent recording.

## Running it

1. Generate the audio once (Windows text-to-speech):

   ```bash
   powershell -ExecutionPolicy Bypass -File eval\make-clips.ps1
   ```

2. Start a test server **without** Supabase keys so nothing touches real users' data, using its own build folder:

   ```bash
   set NEXT_PUBLIC_SUPABASE_URL=&& set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=&& set SUPABASE_SECRET_KEY=&& set NEXT_DIST_DIR=.next-eval&& npx next dev -p 3077
   ```

3. In another window:

   ```bash
   node eval/run.mjs http://localhost:3077
   ```

   To run only some kinds of checks, add `--only=` with any of `clip` (full coaching), `draft`, `drill`, `followup`, and `spin`, for example `--only=followup,spin`.

Each clip is one real AI coaching call, so a full run costs roughly 15 cents. Full reports are saved to `eval/.results/<timestamp>/` (git-ignored). **Read them, don't just count passes:** the automated checks catch rule breaks, but tone and honesty need a human eye. `WARN` lines are prompts for review, not failures.

## Adding a clip

Add an entry to `clips.json` with the speech text, scenario, question, goals (`intent`), `preferences`, and `expect` (for example `"safety": true`), then rerun `make-clips.ps1`. Good additions come from real feedback: when someone says the coach got something wrong, turn it into a clip so it stays fixed.
