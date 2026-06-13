import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookHeart, Home, LogOut, Mic, Radio, Square, Waves } from "lucide-react";
import {
  addJournalEntry,
  addMoodEntry,
  clearLocalHistory,
  deleteLocalHistoryDatabase,
  JournalEntry,
  listJournalEntries,
  listMoodEntries,
  MoodEntry
} from "./lib/db";
import { CalmMusicEngine, tracks, TrackId } from "./lib/music";
import { clearProfile, defaultProfile, hasOnboarded, loadProfile, saveProfile, StudentProfile } from "./lib/preferences";
import { RealtimeSession, RealtimeStatus, ToolCall } from "./lib/realtime";
import { HistoryView } from "./components/HistoryView";
import { IconButton } from "./components/IconButton";
import { MusicDock } from "./components/MusicDock";
import { Onboarding } from "./components/Onboarding";
import { VoiceOrb } from "./components/VoiceOrb";

type View = "voice" | "history";

const WAKE_PHRASES = ["hey ori", "hi ori"];

const statusText: Record<RealtimeStatus, string> = {
  idle: "A quiet space is ready.",
  connecting: "Opening the voice line.",
  listening: "Ori is listening for this turn.",
  sleeping: "Mic is resting.",
  thinking: "Taking a second.",
  speaking: "Ori is speaking.",
  error: "Something needs attention."
};

export function App() {
  const [view, setView] = useState<View>("voice");
  const [profile, setProfile] = useState<StudentProfile>(() => loadProfile());
  const [showOnboarding, setShowOnboarding] = useState(() => !hasOnboarded());
  const [status, setStatus] = useState<RealtimeStatus>("idle");
  const [userLine, setUserLine] = useState("");
  const [assistantLine, setAssistantLine] = useState("One breath at a time.");
  const [error, setError] = useState("");
  const [moods, setMoods] = useState<MoodEntry[]>([]);
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [wakeEnabled, setWakeEnabled] = useState(() => hasOnboarded());
  const [wakeAvailable, setWakeAvailable] = useState(false);
  const [wakeListening, setWakeListening] = useState(false);
  const [wakeNotice, setWakeNotice] = useState("Say Hi Ori or Hey Ori when you need me.");
  const [voiceActive, setVoiceActive] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);
  const [currentTrack, setCurrentTrack] = useState<TrackId | null>(null);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);

  const sessionRef = useRef<RealtimeSession | null>(null);
  const musicRef = useRef<CalmMusicEngine | null>(null);
  const wakeRecognitionRef = useRef<any>(null);
  const activeWindowTimerRef = useRef<number | null>(null);
  const wakeEnabledRef = useRef(wakeEnabled);
  const voiceActiveRef = useRef(voiceActive);
  const showOnboardingRef = useRef(showOnboarding);

  if (!musicRef.current) {
    musicRef.current = new CalmMusicEngine();
  }

  useEffect(() => {
    wakeEnabledRef.current = wakeEnabled;
  }, [wakeEnabled]);

  useEffect(() => {
    voiceActiveRef.current = voiceActive;
  }, [voiceActive]);

  useEffect(() => {
    showOnboardingRef.current = showOnboarding;
  }, [showOnboarding]);

  const refreshHistory = useCallback(async () => {
    const [moodEntries, journalEntries] = await Promise.all([listMoodEntries(), listJournalEntries()]);
    setMoods(moodEntries);
    setJournals(journalEntries);
  }, []);

  useEffect(() => {
    void refreshHistory();
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    setWakeAvailable(Boolean(SpeechRecognition));
  }, [refreshHistory]);

  const playTrack = useCallback(async (trackId: TrackId) => {
    await musicRef.current?.play(trackId);
    setCurrentTrack(trackId);
    setIsMusicPlaying(true);
  }, []);

  const toggleTrack = useCallback(
    (trackId: TrackId) => {
      if (currentTrack === trackId && isMusicPlaying) {
        musicRef.current?.stop();
        setCurrentTrack(null);
        setIsMusicPlaying(false);
        return;
      }
      void playTrack(trackId);
    },
    [currentTrack, isMusicPlaying, playTrack]
  );

  const clearActiveWindowTimer = useCallback(() => {
    if (activeWindowTimerRef.current) {
      window.clearTimeout(activeWindowTimerRef.current);
      activeWindowTimerRef.current = null;
    }
  }, []);

  const sleepRealtimeMic = useCallback(
    (notice = "Back in wake mode. Say Hi Ori or Hey Ori when you need me.") => {
      clearActiveWindowTimer();
      sessionRef.current?.setListening(false);
      voiceActiveRef.current = false;
      setVoiceActive(false);
      setIsUserSpeaking(false);
      setWakeNotice(notice);
    },
    [clearActiveWindowTimer]
  );

  const startActiveWindowTimer = useCallback(() => {
    clearActiveWindowTimer();
    activeWindowTimerRef.current = window.setTimeout(() => {
      sleepRealtimeMic("No rush. I’m back to listening for Hi Ori or Hey Ori.");
    }, 12000);
  }, [clearActiveWindowTimer, sleepRealtimeMic]);

  const handleToolCall = useCallback(
    async (call: ToolCall) => {
      if (call.name === "record_mood") {
        const entry = await addMoodEntry(call.arguments as Parameters<typeof addMoodEntry>[0]);
        await refreshHistory();
        return { ok: true, saved_at: entry.createdAt };
      }

      if (call.name === "add_journal_entry") {
        const entry = await addJournalEntry(call.arguments as Parameters<typeof addJournalEntry>[0]);
        await refreshHistory();
        return { ok: true, saved_at: entry.createdAt };
      }

      if (call.name === "play_music") {
        const requestedTrack = String(call.arguments.track_id || "calm") as TrackId;
        const trackId = tracks.some((track) => track.id === requestedTrack) ? requestedTrack : "calm";
        await playTrack(trackId);
        return { ok: true, playing: trackId };
      }

      if (call.name === "wait_for_user") {
        return { ok: true, status: "waiting" };
      }

      return { ok: false, error: "Unknown tool." };
    },
    [playTrack, refreshHistory]
  );

  const ensureSession = useCallback(async (startListening = false) => {
    setError("");
    if (!sessionRef.current) {
      sessionRef.current = new RealtimeSession({
        onStatus: (nextStatus) => {
          setStatus(nextStatus);
          if (nextStatus === "listening") {
            setVoiceActive(true);
          }
        },
        onUserTranscriptDelta: (delta) =>
          setUserLine((line) => (line === "Turning that into words..." || line === "I’m listening now." ? delta : `${line}${delta}`)),
        onUserTranscriptDone: (transcript) => setUserLine(transcript || ""),
        onAssistantDelta: (delta) => setAssistantLine((line) => (line === "One breath at a time." ? delta : `${line}${delta}`)),
        onAssistantDone: (transcript) => setAssistantLine(transcript || "I’m here."),
        onTurnComplete: () => {
          if (wakeEnabledRef.current) {
            sleepRealtimeMic();
          }
        },
        onEvent: (event) => {
          if (event.type === "input_audio_buffer.speech_started") {
            clearActiveWindowTimer();
            setIsUserSpeaking(true);
            setUserLine("");
            setWakeNotice("I can hear you now.");
          }
          if (event.type === "input_audio_buffer.speech_stopped") {
            setIsUserSpeaking(false);
            setUserLine((line) => line || "Turning that into words...");
          }
          if (event.type === "response.created") {
            setAssistantLine("");
          }
        },
        onToolCall: handleToolCall,
        onError: setError
      });
    }

    await sessionRef.current.connect(profile, { startListening });
    if (startListening) {
      setVoiceActive(true);
    }
  }, [clearActiveWindowTimer, handleToolCall, profile, sleepRealtimeMic]);

  const activateVoiceTurn = useCallback(async () => {
    setError("");
    setWakeNotice("Ori heard you. Speak now.");
    setUserLine("");
    voiceActiveRef.current = true;
    setVoiceActive(true);
    await ensureSession(true);
    sessionRef.current?.setListening(true);
    startActiveWindowTimer();
  }, [ensureSession, startActiveWindowTimer]);

  const toggleListening = useCallback(() => {
    if (!wakeAvailable) {
      void activateVoiceTurn();
      return;
    }

    setWakeEnabled((enabled) => {
      const nextEnabled = !enabled;
      if (!nextEnabled) {
        wakeRecognitionRef.current?.stop?.();
        sleepRealtimeMic("Listening is paused.");
        setWakeListening(false);
      } else {
        setWakeNotice("Listening for Hi Ori or Hey Ori.");
        void ensureSession(false);
      }
      return nextEnabled;
    });
  }, [activateVoiceTurn, ensureSession, sleepRealtimeMic, wakeAvailable]);

  const disconnect = useCallback(() => {
    sessionRef.current?.disconnect();
    sessionRef.current = null;
    voiceActiveRef.current = false;
    setVoiceActive(false);
    setIsUserSpeaking(false);
    setStatus("idle");
  }, []);

  const logout = useCallback(async () => {
    clearActiveWindowTimer();
    sessionRef.current?.disconnect();
    sessionRef.current = null;
    wakeRecognitionRef.current?.stop?.();
    wakeRecognitionRef.current = null;
    musicRef.current?.stop();

    await deleteLocalHistoryDatabase();
    clearProfile();

    setProfile(defaultProfile);
    setMoods([]);
    setJournals([]);
    setWakeEnabled(false);
    setWakeListening(false);
    setWakeNotice("Say Hi Ori or Hey Ori when you need me.");
    voiceActiveRef.current = false;
    setVoiceActive(false);
    setIsUserSpeaking(false);
    setCurrentTrack(null);
    setIsMusicPlaying(false);
    setUserLine("");
    setAssistantLine("One breath at a time.");
    setError("");
    setStatus("idle");
    setView("voice");
    setShowOnboarding(true);
  }, []);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (showOnboarding || !wakeEnabled || voiceActive || !SpeechRecognition) {
      wakeRecognitionRef.current?.stop?.();
      wakeRecognitionRef.current = null;
      setWakeListening(false);
      if (!SpeechRecognition && wakeEnabled) {
        setWakeNotice("Wake phrase is unavailable here. Tap the mic when you want to talk.");
      }
      return;
    }

    let cancelled = false;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";
    wakeRecognitionRef.current = recognition;

    recognition.onresult = (event: any) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0]?.transcript || "";
      }
      const wakeMatch = findWakePhrase(transcript, profile.wakePhrase);
      if (wakeMatch) {
        setWakeListening(false);
        setWakeNotice(`Heard "${wakeMatch}".`);
        voiceActiveRef.current = true;
        recognition.stop();
        void activateVoiceTurn();
      }
    };

    recognition.onend = () => {
      setWakeListening(false);
      if (!cancelled && wakeEnabledRef.current && !voiceActiveRef.current && !showOnboardingRef.current) {
        window.setTimeout(() => {
          try {
            recognition.start();
            setWakeListening(true);
            setWakeNotice("Listening for Hi Ori or Hey Ori.");
          } catch {
            // Some browsers need a short pause before restarting recognition.
          }
        }, 600);
      }
    };

    try {
      recognition.start();
      setWakeListening(true);
      setWakeNotice("Listening for Hi Ori or Hey Ori.");
    } catch {
      setWakeEnabled(false);
      setWakeListening(false);
      setWakeNotice("Tap the mic to start wake listening.");
    }

    return () => {
      cancelled = true;
      recognition.onend = null;
      recognition.stop();
    };
  }, [activateVoiceTurn, profile.wakePhrase, showOnboarding, voiceActive, wakeEnabled]);

  useEffect(() => {
    if (!showOnboarding && wakeEnabled) {
      void ensureSession(false);
    }
  }, [ensureSession, showOnboarding, wakeEnabled]);

  const greeting = useMemo(() => {
    const name = profile.name ? `${profile.name}, ` : "";
    return `${name}${profile.exam || defaultProfile.exam}`;
  }, [profile]);

  const isListening = voiceActive && status !== "speaking" && status !== "thinking";
  const isStandby = wakeEnabled && !voiceActive && !showOnboarding;
  const isPaused = !wakeEnabled && !showOnboarding;
  const liveStatusText = isPaused
    ? "Listening is paused."
    : voiceActive
      ? isUserSpeaking
        ? "Hearing you now."
        : statusText[status]
      : wakeListening
        ? "Wake mode is on."
        : status === "connecting"
          ? statusText.connecting
          : "Wake standby is ready.";
  const userPlaceholder = voiceActive
    ? isUserSpeaking
      ? "Hearing you..."
      : "Speak now. Ori is listening for this turn."
    : isPaused
      ? "Listening is paused."
      : "Say “Hi Ori” or “Hey Ori” to begin.";

  return (
    <div className={`appShell ${isPaused ? "isPaused" : ""}`}>
      <div className="softGrid" aria-hidden="true" />

      <header className="topBar">
        <button className="brandButton" type="button" onClick={() => setView("voice")}>
          <Waves size={22} />
          <span>Ori</span>
        </button>
        <div className="topActions">
          <IconButton
            label="Voice"
            icon={<Home size={18} />}
            active={view === "voice"}
            onClick={() => setView("voice")}
          />
          <IconButton
            label="Journal"
            icon={<BookHeart size={18} />}
            active={view === "history"}
            onClick={() => {
              setView("history");
              void refreshHistory();
            }}
          />
          <IconButton label="Log out and clear local data" icon={<LogOut size={18} />} onClick={() => void logout()} />
        </div>
      </header>

      {view === "voice" ? (
        <main className="voiceView">
          <section className="voiceStage">
            <p className="eyebrowText">{greeting}</p>
            <VoiceOrb
              status={status}
              isListening={Boolean(isListening)}
              isStandby={isStandby}
              isPaused={isPaused}
              onClick={toggleListening}
            />
            <p className="statusLine">{liveStatusText}</p>
            <p className="wakeLine">{wakeNotice}</p>
            <div className="transcriptStack" aria-live="polite">
              <div className="transcriptBubble userTranscript">
                <span>You</span>
                <p>{userLine || userPlaceholder}</p>
              </div>
              <div className="transcriptBubble assistantTranscript">
                <span>Ori</span>
                <p>{assistantLine || "I’m here."}</p>
              </div>
            </div>
            {error ? <p className="errorLine">{error}</p> : null}

            <div className="controlRail">
              <IconButton
                label={wakeEnabled ? "Stop listening" : "Start wake listening"}
                icon={<Mic size={18} />}
                active={wakeEnabled}
                onClick={toggleListening}
              />
              <IconButton label="End voice session" icon={<Square size={18} />} onClick={disconnect} />
              <IconButton
                label={wakeAvailable ? "Wake phrases: Hi Ori, Hey Ori" : "Wake phrase unavailable"}
                icon={<Radio size={18} />}
                active={wakeEnabled}
                onClick={toggleListening}
              />
            </div>
          </section>

          <MusicDock tracks={tracks} currentTrack={currentTrack} isPlaying={isMusicPlaying} onToggleTrack={toggleTrack} />
        </main>
      ) : (
        <HistoryView
          moods={moods}
          journals={journals}
          onClear={() => {
            void clearLocalHistory().then(refreshHistory);
          }}
        />
      )}

      {showOnboarding ? (
        <Onboarding
          initialProfile={profile}
          onComplete={(nextProfile) => {
            saveProfile(nextProfile);
            setProfile(nextProfile);
            setWakeEnabled(true);
            setWakeNotice("Listening for Hi Ori or Hey Ori.");
            setShowOnboarding(false);
          }}
        />
      ) : null}
    </div>
  );
}

function findWakePhrase(transcript: string, customPhrase?: string) {
  const normalized = transcript.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const phrases = [customPhrase, ...WAKE_PHRASES]
    .filter((phrase): phrase is string => Boolean(phrase))
    .map((phrase) => phrase.toLowerCase().trim());

  return phrases.find((phrase) => normalized.includes(phrase)) || "";
}
