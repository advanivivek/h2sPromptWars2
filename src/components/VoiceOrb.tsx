import { Mic, MicOff } from "lucide-react";
import type { RealtimeStatus } from "../lib/realtime";

type VoiceOrbProps = {
  status: RealtimeStatus;
  isListening: boolean;
  isStandby: boolean;
  isPaused: boolean;
  onClick: () => void;
};

export function VoiceOrb({ status, isListening, isStandby, isPaused, onClick }: VoiceOrbProps) {
  const label = isPaused ? "Start wake listening" : isListening ? "Stop listening" : "Wake standby";
  const orbText = isPaused ? "Paused" : isListening ? "Listening" : isStandby ? "Say Hi Ori" : "Ori";

  return (
    <button
      type="button"
      className={`voiceOrb status-${status} ${isListening ? "isListening" : ""} ${isStandby ? "isStandby" : ""} ${
        isPaused ? "isPaused" : ""
      }`}
      onClick={onClick}
      aria-label={label}
      aria-pressed={!isPaused}
    >
      <span className="breathRing breathRingOne" />
      <span className="breathRing breathRingTwo" />
      <span className="orbCore">
        <span className="orbIcon">{isListening ? <Mic size={34} /> : <MicOff size={34} />}</span>
        <span className="orbLabel">{orbText}</span>
      </span>
    </button>
  );
}
