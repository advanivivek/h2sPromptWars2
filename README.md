# Ori Study Voice

A calm OpenAI Realtime voice companion for students preparing for boards, JEE, NEET, and other high-pressure exams.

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
- Includes a separate local mood chart and journal view.
- Supports a browser wake phrase when Web Speech recognition is available.

## Notes

Local mood and journal data stays in the browser. The server only creates short-lived OpenAI Realtime client secrets and never sends the OpenAI API key to the client.
