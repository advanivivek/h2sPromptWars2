import { Pause, Play } from "lucide-react";
import type { CSSProperties } from "react";
import { MusicTrack, TrackId } from "../lib/music";

type MusicDockProps = {
  tracks: MusicTrack[];
  currentTrack: TrackId | null;
  isPlaying: boolean;
  onToggleTrack: (trackId: TrackId) => void;
};

export function MusicDock({ tracks, currentTrack, isPlaying, onToggleTrack }: MusicDockProps) {
  return (
    <div className="musicDock" aria-label="Music controls">
      {tracks.map((track) => {
        const active = currentTrack === track.id && isPlaying;

        return (
          <button
            key={track.id}
            type="button"
            className={`trackButton ${active ? "isActive" : ""}`}
            onClick={() => onToggleTrack(track.id)}
            aria-label={`${active ? "Pause" : "Play"} ${track.title} music`}
            aria-pressed={active}
            style={{ "--track-color": track.color } as CSSProperties}
          >
            <span className="trackIcon">{active ? <Pause size={16} /> : <Play size={16} />}</span>
            <span>
              <strong>{track.title}</strong>
              <small>{track.caption}</small>
            </span>
          </button>
        );
      })}
    </div>
  );
}
