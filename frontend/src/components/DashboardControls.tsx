/** Controls of the dashboard view. They only call updateView; the URL holds the state. */
import type { SpeakerSummary } from "../api/types";
import { activePreset, PRESETS } from "../dashboard/presets";
import { SERIES } from "../dashboard/series";
import { BOARD_SIZE, resolveSpeakers, speakersByRecency } from "../dashboard/transform";
import type { UpdateView } from "../dashboard/useDashboardView";
import { SERIES_IDS, type DashboardView, type SeriesId } from "../dashboard/view";
import styles from "./DashboardControls.module.css";

interface DashboardControlsProps {
  view: DashboardView;
  updateView: UpdateView;
  speakers: SpeakerSummary[];
  seriesColors: Record<SeriesId, string>;
  /** "YYYY-MM-DD", for the relative presets. */
  today: string;
}

export function DashboardControls({
  view,
  updateView,
  speakers,
  seriesColors,
  today,
}: DashboardControlsProps) {
  return (
    <div className={styles.controls}>
      <DateRangeControl view={view} updateView={updateView} today={today} />
      <SeriesControl view={view} updateView={updateView} seriesColors={seriesColors} />
      <SpeakerControl view={view} updateView={updateView} speakers={speakers} />
    </div>
  );
}

type ControlProps = Pick<DashboardControlsProps, "view" | "updateView">;

function DateRangeControl({ view, updateView, today }: ControlProps & { today: string }) {
  const active = activePreset(view, today);
  return (
    <fieldset className={styles.group}>
      <legend>Date range</legend>
      <div className={styles.row}>
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={active?.id === preset.id}
            onClick={() => updateView(preset.range(today))}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <label>
          From
          <input
            type="date"
            value={view.from ?? ""}
            onChange={(event) => updateView({ from: event.target.value || null })}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={view.to ?? ""}
            onChange={(event) => updateView({ to: event.target.value || null })}
          />
        </label>
      </div>
    </fieldset>
  );
}

function SeriesControl({
  view,
  updateView,
  seriesColors,
}: ControlProps & { seriesColors: Record<SeriesId, string> }) {
  function toggle(id: SeriesId) {
    const visible = view.series.includes(id);
    updateView({
      series: visible ? view.series.filter((other) => other !== id) : [...view.series, id],
    });
  }

  // Doubles as the chart legend: each checkbox carries the series' line colour.
  return (
    <fieldset className={styles.group}>
      <legend>Series</legend>
      {SERIES_IDS.map((id) => (
        <label key={id} className={styles.check}>
          <input type="checkbox" checked={view.series.includes(id)} onChange={() => toggle(id)} />
          <span className={styles.swatch} style={{ background: seriesColors[id] }} />
          {SERIES[id].label}
        </label>
      ))}
    </fieldset>
  );
}

function SpeakerControl({
  view,
  updateView,
  speakers,
}: ControlProps & { speakers: SpeakerSummary[] }) {
  const ranking = speakersByRecency(speakers);
  const selected = resolveSpeakers(view.speakers, speakers);
  const selectedNames = selected === "all" ? ranking : selected;
  const countByName = new Map(speakers.map((s) => [s.name, s.speech_count]));

  function toggle(name: string) {
    const next = new Set(selectedNames);
    if (next.has(name)) {
      next.delete(name);
    } else {
      next.add(name);
    }
    // Most recently active first, so lanes keep a stable order.
    updateView({ speakers: { mode: "custom", names: ranking.filter((n) => next.has(n)) } });
  }

  const mode = view.speakers.mode;
  return (
    <fieldset className={styles.group}>
      <legend>Speakers on the timeline</legend>
      <div className={styles.row}>
        <button
          type="button"
          aria-pressed={mode === "current"}
          title={`The ${BOARD_SIZE} speakers who spoke most recently`}
          onClick={() => updateView({ speakers: { mode: "current" } })}
        >
          Current Board
        </button>
        <button
          type="button"
          aria-pressed={mode === "all"}
          onClick={() => updateView({ speakers: { mode: "all" } })}
        >
          All speakers
        </button>
      </div>
      <details className={styles.picker}>
        <summary>Choose speakers ({selected === "all" ? "all" : selected.length} selected)</summary>
        <ul className={styles.speakerList}>
          {ranking.map((name) => (
            <li key={name}>
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={selectedNames.includes(name)}
                  onChange={() => toggle(name)}
                />
                {name}
                <span className={styles.count}>{countByName.get(name)}</span>
              </label>
            </li>
          ))}
        </ul>
      </details>
    </fieldset>
  );
}
