import type { StudentProfile } from "./preferences";

export type RealtimeStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "sleeping"
  | "thinking"
  | "speaking"
  | "error";

export type ToolCall = {
  name: string;
  call_id: string;
  arguments: Record<string, unknown>;
};

type Callbacks = {
  onStatus: (status: RealtimeStatus) => void;
  onUserTranscriptDelta: (delta: string) => void;
  onUserTranscriptDone: (transcript: string) => void;
  onAssistantDelta: (delta: string) => void;
  onAssistantDone: (transcript: string) => void;
  onTurnComplete?: () => void;
  onEvent?: (event: Record<string, unknown>) => void;
  onToolCall: (call: ToolCall) => Promise<Record<string, unknown>>;
  onError: (message: string) => void;
};

export class RealtimeSession {
  private callbacks: Callbacks;
  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private connected = false;
  private listening = false;
  private desiredListening = false;

  constructor(callbacks: Callbacks) {
    this.callbacks = callbacks;
  }

  get isConnected() {
    return this.connected;
  }

  get isListening() {
    return this.listening;
  }

  async connect(profile: StudentProfile, options: { startListening?: boolean } = {}) {
    this.desiredListening = Boolean(options.startListening);

    if (this.connected) {
      this.setListening(this.desiredListening);
      return;
    }

    this.callbacks.onStatus("connecting");

    try {
      const tokenResponse = await fetch("/api/realtime/client-secret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName: profile.name,
          examName: profile.exam
        })
      });

      const tokenData = await tokenResponse.json();
      if (!tokenResponse.ok || !tokenData.value) {
        throw new Error(tokenData.error || "Realtime session could not start.");
      }

      const ephemeralKey = tokenData.value as string;
      const pc = new RTCPeerConnection();
      const dc = pc.createDataChannel("oai-events");

      this.peerConnection = pc;
      this.dataChannel = dc;
      this.remoteAudio = document.createElement("audio");
      this.remoteAudio.autoplay = true;

      pc.ontrack = (event) => {
        if (this.remoteAudio) {
          this.remoteAudio.srcObject = event.streams[0];
        }
      };

      dc.addEventListener("open", () => {
        this.connected = true;
        this.setListening(this.desiredListening);
      });
      dc.addEventListener("message", (event) => this.handleMessage(event));
      dc.addEventListener("close", () => {
        this.connected = false;
        this.listening = false;
        this.callbacks.onStatus("idle");
      });

      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });

      this.localStream.getAudioTracks().forEach((track) => {
        // Wake standby keeps the WebRTC session warm while preventing student audio from reaching Realtime.
        track.enabled = this.desiredListening;
        pc.addTrack(track, this.localStream as MediaStream);
      });

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const sdpResponse = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${ephemeralKey}`,
          "Content-Type": "application/sdp"
        }
      });

      if (!sdpResponse.ok) {
        const detail = await sdpResponse.text();
        throw new Error(detail || "OpenAI Realtime WebRTC connection failed.");
      }

      const answer = {
        type: "answer" as RTCSdpType,
        sdp: await sdpResponse.text()
      };
      await pc.setRemoteDescription(answer);
    } catch (error) {
      this.disconnect();
      const message = error instanceof Error ? error.message : String(error);
      this.callbacks.onError(message);
      this.callbacks.onStatus("error");
    }
  }

  setListening(enabled: boolean) {
    this.desiredListening = enabled;
    this.listening = enabled;
    this.localStream?.getAudioTracks().forEach((track) => {
      // Muting the media track is the privacy boundary between passive wake mode and an active support turn.
      track.enabled = enabled;
    });
    this.callbacks.onStatus(enabled ? "listening" : "sleeping");
  }

  toggleListening() {
    this.setListening(!this.listening);
  }

  disconnect() {
    this.connected = false;
    this.listening = false;
    this.dataChannel?.close();
    this.peerConnection?.close();
    this.localStream?.getTracks().forEach((track) => track.stop());

    if (this.remoteAudio) {
      this.remoteAudio.pause();
      this.remoteAudio.srcObject = null;
    }

    this.dataChannel = null;
    this.peerConnection = null;
    this.localStream = null;
    this.remoteAudio = null;
    this.callbacks.onStatus("idle");
  }

  private handleMessage(message: MessageEvent<string>) {
    const event = safeParse(message.data);
    this.callbacks.onEvent?.(event);

    switch (event.type) {
      case "input_audio_buffer.speech_started":
        this.callbacks.onStatus("listening");
        break;
      case "response.created":
        this.callbacks.onStatus("thinking");
        break;
      case "response.output_audio.delta":
        this.callbacks.onStatus("speaking");
        break;
      case "response.output_audio_transcript.delta":
        if (typeof event.delta === "string") {
          this.callbacks.onAssistantDelta(event.delta);
        }
        break;
      case "response.output_audio_transcript.done":
        if (typeof event.transcript === "string") {
          this.callbacks.onAssistantDone(event.transcript);
        }
        break;
      case "conversation.item.input_audio_transcription.delta":
        if (typeof event.delta === "string") {
          this.callbacks.onUserTranscriptDelta(event.delta);
        }
        break;
      case "conversation.item.input_audio_transcription.completed":
        if (typeof event.transcript === "string") {
          this.callbacks.onUserTranscriptDone(event.transcript);
        }
        break;
      case "response.done":
        void this.handleResponseDone(event);
        break;
      case "error":
        this.callbacks.onError(readRealtimeError(event));
        this.callbacks.onStatus("error");
        break;
      default:
        break;
    }
  }

  private async handleResponseDone(event: Record<string, unknown>) {
    const response = event.response as { output?: Array<Record<string, unknown>> } | undefined;
    const calls = (response?.output || []).filter((item) => item.type === "function_call");

    if (!calls.length) {
      this.callbacks.onTurnComplete?.();
      this.callbacks.onStatus(this.listening ? "listening" : "sleeping");
      return;
    }

    let shouldCreateResponse = false;
    for (const item of calls) {
      const name = String(item.name || "");
      const callId = String(item.call_id || "");
      const args = safeParse(String(item.arguments || "{}"));
      const result = await this.callbacks.onToolCall({
        name,
        call_id: callId,
        arguments: typeof args === "object" && args ? args : {}
      });

      this.send({
        type: "conversation.item.create",
        item: {
          type: "function_call_output",
          call_id: callId,
          output: JSON.stringify(result)
        }
      });

      if (name !== "wait_for_user") {
        shouldCreateResponse = true;
      }
    }

    if (shouldCreateResponse) {
      this.send({ type: "response.create" });
    } else {
      this.callbacks.onTurnComplete?.();
      this.callbacks.onStatus(this.listening ? "listening" : "sleeping");
    }
  }

  private send(event: Record<string, unknown>) {
    if (this.dataChannel?.readyState === "open") {
      this.dataChannel.send(JSON.stringify(event));
    }
  }
}

function safeParse(text: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function readRealtimeError(event: Record<string, unknown>) {
  const error = event.error as { message?: string; type?: string } | undefined;
  return error?.message || error?.type || "Realtime session error.";
}
