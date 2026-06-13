import { Trash2 } from "lucide-react";
import type { CSSProperties } from "react";
import type { JournalEntry, MoodEntry } from "../lib/db";
import { IconButton } from "./IconButton";

type HistoryViewProps = {
  moods: MoodEntry[];
  journals: JournalEntry[];
  onClear: () => void;
};

export function HistoryView({ moods, journals, onClear }: HistoryViewProps) {
  const latestMood = moods[0];
  const averageMood = average(moods.map((entry) => entry.moodScore));
  const averageStress = average(moods.map((entry) => entry.stressScore));

  return (
    <main className="historyView">
      <section className="historyHeader">
        <div>
          <p className="eyebrowText">Local journal</p>
          <h1>Your week has data, not judgment.</h1>
        </div>
        <IconButton label="Clear local history" icon={<Trash2 size={18} />} onClick={onClear} />
      </section>

      <section className="moodSummary">
        <div className="summaryTile">
          <span>Mood</span>
          <strong>{averageMood || "—"}</strong>
          <small>average</small>
        </div>
        <div className="summaryTile">
          <span>Stress</span>
          <strong>{averageStress || "—"}</strong>
          <small>average</small>
        </div>
        <div className="summaryTile">
          <span>Latest</span>
          <strong>{latestMood?.moodLabel || "—"}</strong>
          <small>{latestMood ? formatDate(latestMood.createdAt) : "no check-ins"}</small>
        </div>
      </section>

      <section className="chartSection">
        <h2>Mood garden</h2>
        {moods.length ? <MoodGarden entries={moods.slice(0, 14).reverse()} /> : <EmptyState text="No mood notes yet." />}
      </section>

      <section className="journalSection">
        <h2>Journal</h2>
        {journals.length ? (
          <div className="journalList">
            {journals.map((entry) => (
              <article className="journalCard" key={entry.id}>
                <div className="journalMeta">
                  <span>{formatDate(entry.createdAt)}</span>
                  {entry.moodLabel ? <span>{entry.moodLabel}</span> : null}
                </div>
                <h3>{entry.title}</h3>
                <p>{entry.body}</p>
                {entry.tags.length ? (
                  <div className="tagRow">
                    {entry.tags.map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState text="No journal entries yet." />
        )}
      </section>
    </main>
  );
}

function MoodGarden({ entries }: { entries: MoodEntry[] }) {
  return (
    <div className="moodGarden" role="img" aria-label="Emoji mood history. Higher emoji means a lighter mood. Taller warm shadow means higher stress.">
      <div className="gardenAxis" aria-hidden="true">
        <span>lighter</span>
        <span>steady</span>
        <span>heavy</span>
      </div>
      <div className="gardenPlot">
        {entries.map((entry, index) => {
          // The garden trades clinical axes for a student-friendly view: emoji height = mood, warm ribbon = stress.
          const moodHeight = 8 + ((entry.moodScore - 1) / 9) * 78;
          const stressHeight = 12 + ((entry.stressScore - 1) / 9) * 70;
          const rotate = [-8, 5, -3, 9, -6, 4][index % 6];
          const scale = [1, 1.12, 0.96, 1.18, 1.04][index % 5];

          return (
            <div
              className="gardenDay"
              key={entry.id}
              style={
                {
                  "--mood-height": `${moodHeight}%`,
                  "--stress-height": `${stressHeight}%`,
                  "--emoji-rotate": `${rotate}deg`,
                  "--emoji-scale": scale
                } as CSSProperties
              }
              title={`${formatDate(entry.createdAt)}: mood ${entry.moodScore}, stress ${entry.stressScore}`}
            >
              <span className="stressRibbon" aria-hidden="true" />
              <span className="moodEmoji" aria-hidden="true">
                {moodEmoji(entry)}
              </span>
              <small>{shortDate(entry.createdAt)}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function moodEmoji(entry: MoodEntry) {
  if (entry.stressScore >= 8 && entry.moodScore <= 5) return "😵‍💫";
  if (entry.moodScore >= 8) return "🌞";
  if (entry.moodScore >= 6) return "🙂";
  if (entry.moodScore >= 4) return "😐";
  if (entry.moodScore >= 2) return "😟";
  return "🌧️";
}

function EmptyState({ text }: { text: string }) {
  return <div className="emptyState">{text}</div>;
}

function average(values: number[]) {
  if (!values.length) return "";
  return (values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(1);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function shortDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric"
  }).format(new Date(value));
}
