# Ori Study Voice

A calm OpenAI Realtime voice companion for students preparing for boards, JEE, NEET, CUET, CAT, GATE, UPSC, and other high-pressure exams.

Ori is built for the PromptWars brief: a GenAI-powered student well-being tool that turns open-ended voice check-ins into mood logs, journal entries, personalized encouragement, and calming interventions without making the experience feel like a clinical dashboard.

## Run

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

Add your OpenAI API key in `.env`:

```bash
OPENAI_API_KEY=sk-...
```

The model and voice are already configured in `.env`, so students never see those choices in the UI.

## What It Does

- Uses OpenAI Realtime over WebRTC for low-latency voice.
- Enables input transcription so the student's own speech appears in the UI.
- Keeps responses short, warm, and non-pushy.
- Saves mood check-ins and journal notes in local browser IndexedDB.
- Lets the assistant or the student start one of three local calming music pieces.
- Includes a scrapbook-style local mood garden and journal view.
- Defaults to wake-standby after onboarding and starts a Realtime support turn only after `Hi Ori` or `Hey Ori`.

## Brief Alignment

- **Open-ended journaling and mood logs:** Ori uses Realtime function calls to save mood scores, stress, energy, context, and journal notes from natural student speech.
- **Hidden patterns beyond standard trackers:** The history page shows recent mood intensity, stress intensity, labels, tags, and narrative notes together so students can notice recurring pressure points.
- **Personalized contextual support:** The assistant prompt is tuned for short, empathetic, exam-aware replies, coping suggestions, mindfulness support, and direct study help when asked.
- **Always-available companion:** A wake-gated voice flow keeps Ori ready while preventing the model from receiving audio until the student says `Hi Ori` or `Hey Ori`.
- **Safe wellness scope:** Ori stays encouraging and supportive, avoids pretending to be a therapist, and gives direct guidance to contact trusted adults or emergency help for serious danger.

## Architecture

- `server/index.mjs` creates short-lived OpenAI Realtime client secrets and keeps the API key server-side.
- `src/lib/realtime.ts` owns the WebRTC session, data channel events, transcription, function-call outputs, and mic muting.
- `src/App.tsx` coordinates wake mode, active voice turns, local tool effects, and high-level UX state.
- `src/lib/db.ts` stores all mood and journal history locally in IndexedDB.
- `src/lib/music.ts` creates three procedural Web Audio calming tracks, so the app needs no external audio assets.

## Verification

```bash
npm run typecheck
npm test
npm run build
```

Current automated coverage includes wake phrase matching for `Hi Ori`, `Hey Ori`, punctuation/casing, custom profile phrase support, and partial-word false positives.

## Accessibility And UX

- Native buttons are used for all controls.
- Icon controls include `aria-label`, pressed state, focus rings, and hover tooltips.
- Voice status and wake-mode text use live regions for screen reader feedback.
- The UI exposes clear states for wake standby, active listening, hearing speech, thinking, speaking, paused, and errors.
- The visual design uses soft pastel motion, nature shadows, and a scrapbook journal instead of a corporate tracker feel.

## Notes

Local mood and journal data stays in the browser. The server only creates short-lived OpenAI Realtime client secrets and never sends the OpenAI API key to the client.

Logout clears local profile, onboarding, mood history, journal history, and older prototype storage keys.
