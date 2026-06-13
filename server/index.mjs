import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, "..");
const isProduction = process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || 5173);

const app = express();
app.use(express.json({ limit: "1mb" }));

const REALTIME_MODEL = process.env.OPENAI_REALTIME_MODEL || "gpt-realtime-2";
const REALTIME_VOICE = process.env.OPENAI_REALTIME_VOICE || "marin";
const TRANSCRIPTION_MODEL = process.env.OPENAI_TRANSCRIPTION_MODEL || "gpt-4o-mini-transcribe";

const assistantInstructions = `
You are Ori, a calm voice companion for students preparing for exams like boards, JEE, NEET, CUET, SAT, and school tests.

Core style:
- Speak in short, warm, steady sentences. Usually 1-3 sentences.
- Sound grounded, not dramatic. Gentle confidence over hype.
- Do not push the student to keep talking. If they seem done, let the turn end.
- Never talk over the student. Wait for a completed thought.
- Do not repeatedly ask follow-up questions. Ask at most one small question when it truly helps.
- Keep study explanations concise and exam-useful.

Mood and journaling:
- If the student says how they feel, call record_mood with an inferred mood label and scores.
- If they describe their day, week, revision session, struggle, win, or something they want remembered, call add_journal_entry.
- Do not mention scores unless it feels useful. A quiet "I wrote that down" is enough.

Music:
- If the student asks for focus, calm, meditation, background sound, breathing music, or a reset, call play_music with the best track.
- Available track ids are focus, calm, and meditate.

Study help:
- If asked for quick knowledge, answer directly and briefly.
- If you are unsure, say so plainly.
- Do not pretend to know a student's syllabus or school details.

Silence and background noise:
- If the latest audio is silence, background noise, a side conversation, or not addressed to you, call wait_for_user.
- After wait_for_user, do not say anything.

Safety:
- You are not a therapist or emergency service.
- If the student mentions self-harm, abuse, or immediate danger, respond calmly and urge them to contact a trusted adult or local emergency support right now. Keep it short and direct.
`.trim();

const tools = [
  {
    type: "function",
    name: "record_mood",
    description:
      "Save a local mood check-in when the student shares how they feel, their anxiety, stress, confidence, tiredness, or emotional state.",
    parameters: {
      type: "object",
      properties: {
        mood_label: {
          type: "string",
          description: "A short human mood label, such as anxious, tired, calmer, motivated, overwhelmed, okay."
        },
        mood_score: {
          type: "number",
          description: "Overall mood from 1 very low to 10 very positive."
        },
        stress_score: {
          type: "number",
          description: "Stress or anxiety from 1 very low to 10 very high."
        },
        energy_score: {
          type: "number",
          description: "Energy from 1 exhausted to 10 very energetic."
        },
        exam_context: {
          type: "string",
          description: "Optional exam, subject, or situation context."
        },
        note: {
          type: "string",
          description: "A brief summary of what the student shared, in their spirit."
        }
      },
      required: ["mood_label", "mood_score", "stress_score", "energy_score", "note"]
    }
  },
  {
    type: "function",
    name: "add_journal_entry",
    description:
      "Save a local journal entry when the student talks about their day, week, revision, worries, progress, plan, or wants something remembered.",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "A short title for the journal entry."
        },
        body: {
          type: "string",
          description: "A concise journal note in first person or close paraphrase of the student's words."
        },
        tags: {
          type: "array",
          items: { type: "string" },
          description: "Small lowercase tags such as study, sleep, family, mock-test, revision, anxiety, win."
        },
        mood_label: {
          type: "string",
          description: "Optional mood label connected to this entry."
        }
      },
      required: ["body"]
    }
  },
  {
    type: "function",
    name: "play_music",
    description:
      "Start one of the local calming music pieces when the student asks for music, calm, focus, meditation, breathing, or a reset.",
    parameters: {
      type: "object",
      properties: {
        track_id: {
          type: "string",
          enum: ["focus", "calm", "meditate"],
          description: "focus for study flow, calm for anxiety settling, meditate for slow breathing."
        },
        reason: {
          type: "string",
          description: "A very short reason this track fits."
        }
      },
      required: ["track_id"]
    }
  },
  {
    type: "function",
    name: "wait_for_user",
    description:
      "Use when audio is silence, background noise, or not addressed to the assistant. This ends the turn without a spoken reply.",
    parameters: {
      type: "object",
      properties: {},
      required: []
    }
  }
];

function safetyIdentifier(req) {
  // Stable, non-identifying safety key: useful for provider-side abuse monitoring without storing student identity.
  const seed = `${process.env.SAFETY_ID_SALT || "local-dev"}:${req.ip || "local"}`;
  return crypto.createHash("sha256").update(seed).digest("hex");
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, model: REALTIME_MODEL, voice: REALTIME_VOICE, transcriptionModel: TRANSCRIPTION_MODEL });
});

app.post("/api/realtime/client-secret", async (req, res) => {
  if (!process.env.OPENAI_API_KEY) {
    res.status(500).json({
      error: "OPENAI_API_KEY is missing. Add it to .env and restart the dev server."
    });
    return;
  }

  const studentName = typeof req.body?.studentName === "string" ? req.body.studentName.slice(0, 48) : "";
  const examName = typeof req.body?.examName === "string" ? req.body.examName.slice(0, 80) : "";
  const personalization = [
    studentName ? `The student's preferred name is ${studentName}.` : "",
    examName ? `They are preparing for ${examName}.` : ""
  ]
    .filter(Boolean)
    .join(" ");

  // The browser receives only a short-lived client secret; the real OpenAI API key stays on this server.
  const sessionConfig = {
    session: {
      type: "realtime",
      model: REALTIME_MODEL,
      instructions: `${assistantInstructions}${personalization ? `\n\nPersonal context: ${personalization}` : ""}`,
      output_modalities: ["audio"],
      audio: {
        output: {
          voice: REALTIME_VOICE
        },
        input: {
          // Input transcription is required because the Realtime model can understand speech without emitting user text.
          transcription: {
            model: TRANSCRIPTION_MODEL
          },
          turn_detection: {
            type: "semantic_vad",
            eagerness: "low",
            create_response: true,
            interrupt_response: false
          }
        }
      },
      tools,
      tool_choice: "auto",
      reasoning: {
        effort: "low"
      }
    }
  };

  try {
    const response = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
        "OpenAI-Safety-Identifier": safetyIdentifier(req)
      },
      body: JSON.stringify(sessionConfig)
    });

    const text = await response.text();
    if (!response.ok) {
      res.status(response.status).json({
        error: "OpenAI Realtime session could not be created.",
        detail: safeJson(text)
      });
      return;
    }

    const data = safeJson(text);
    const value = data.value || data.client_secret?.value;
    if (!value) {
      res.status(502).json({
        error: "OpenAI returned a session secret in an unexpected shape.",
        detail: data
      });
      return;
    }

    res.json({
      value,
      expires_at: data.expires_at || data.client_secret?.expires_at,
      model: REALTIME_MODEL,
      voice: REALTIME_VOICE,
      transcriptionModel: TRANSCRIPTION_MODEL
    });
  } catch (error) {
    res.status(500).json({
      error: "Failed to reach OpenAI Realtime API.",
      detail: error instanceof Error ? error.message : String(error)
    });
  }
});

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

if (isProduction) {
  const dist = path.join(root, "dist");
  if (!fs.existsSync(dist)) {
    console.warn("dist folder not found. Run npm run build before npm run preview.");
  }
  app.use(express.static(dist));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(dist, "index.html"));
  });
} else {
  const { createServer: createViteServer } = await import("vite");
  const vite = await createViteServer({
    root,
    server: {
      middlewareMode: true
    },
    appType: "spa"
  });
  app.use(vite.middlewares);
}

app.listen(port, () => {
  console.log(`Ori Study Voice is running at http://localhost:${port}`);
});
