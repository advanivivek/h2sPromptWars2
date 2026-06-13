# PromptWars Submission Notes

## Problem Statement Fit

Ori Study Voice helps students preparing for board exams and competitive entrance tests monitor stress, mood, and self-talk through a calm conversational interface. Instead of asking students to fill rigid forms, Ori listens to open-ended reflections, uses Realtime tool calls to save structured mood and journal data, and responds with short personalized support.

## Core Flows

1. Student completes a short onboarding with name and exam context.
2. Ori enters wake-standby and waits for `Hi Ori` or `Hey Ori`.
3. After the wake phrase, the OpenAI Realtime mic opens for that turn only.
4. Ori can record mood scores, save journal entries, play calming music, or give concise study/wellness support.
5. The student can review a scrapbook-style mood garden and journal history.
6. Logout clears local profile, onboarding, mood, and journal data.

## Judging Criteria Coverage

- **Code quality:** Typed React modules, separated Realtime/session/storage/music/wake concerns, minimal comments around non-obvious safety and privacy decisions.
- **Problem alignment:** Focuses on high-stakes exam anxiety, burnout, journaling, mood logging, contextual encouragement, mindfulness, and calming audio.
- **Efficiency:** WebRTC Realtime for low-latency voice, browser-local IndexedDB for fast persistence, procedural Web Audio instead of external music assets.
- **Testing:** Vitest coverage for wake phrase matching, including punctuation, casing, custom phrase behavior, and false-positive prevention.
- **Accessibility:** Native buttons, ARIA labels, pressed states, live status regions, visible focus rings, clear paused/wake/listening/speaking states.
- **Safety and privacy:** API key remains server-side, Realtime client secrets are short-lived, mood/journal data remains local, passive wake mode keeps the OpenAI mic track muted.

## Verification Commands

```bash
npm run typecheck
npm test
npm run build
```

## Browser Note

Wake standby uses the browser Web Speech API. If a browser does not support it, the UI tells the student to tap the mic to start a voice turn manually.
