/** Controls of the dashboard view. They only call updateView; the URL holds the state. */
import type { SpeakerSummary } from "../api/types";
import { activePreset, PRESETS } from "../dashboard/presets";
import { SERIES } from "../dashboard/series";
import { BOARD_SIZE, resolveSpeakers, speakersByRecency } from "../dashboard/transform";
import type { UpdateView } from "../dashboard/useDashboardView";
import { SERIES_IDS, type DashboardView, type SeriesId } from "../dashboard/view";
import { DateField } from "./DateField";
import { Button } from "./ui/button";

// Classes without a prefix are for phones; "sm:" ones apply from 640 px up.
// Shared by the three control groups. flex-auto: they grow to fill the row, so together they are
// as wide as the chart below them.
const GROUP = "flex min-w-0 flex-auto flex-col gap-2 rounded-lg border border-border px-4 py-3";
const LEGEND = "px-1 text-sm font-semibold";
const ROW = "flex flex-wrap items-end gap-2";
const CHECK = "flex items-center gap-2 py-2 text-sm sm:py-0";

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
    <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:flex-wrap">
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
    <fieldset className={GROUP}>
      <legend className={LEGEND}>Date range</legend>
      <div className={ROW}>
        {PRESETS.map((preset) => (
          <Button
            key={preset.id}
            variant="outline"
            className="flex-auto sm:flex-none"
            aria-pressed={active?.id === preset.id}
            onClick={() => updateView(preset.range(today))}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className={ROW}>
        <DateField label="From" value={view.from} onChange={(from) => updateView({ from })} />
        <DateField label="To" value={view.to} onChange={(to) => updateView({ to })} />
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
    <fieldset className={GROUP}>
      <legend className={LEGEND}>Series</legend>
      {SERIES_IDS.map((id) => (
        <label key={id} className={CHECK}>
          <input
            type="checkbox"
            className="m-0.75"
            checked={view.series.includes(id)}
            onChange={() => toggle(id)}
          />
          <span className="h-1 w-4 rounded-xs" style={{ background: seriesColors[id] }} />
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
    <fieldset className={GROUP}>
      <legend className={LEGEND}>Speakers on the timeline</legend>
      <div className={ROW}>
        <Button
          variant="outline"
          className="flex-auto sm:flex-none"
          aria-pressed={mode === "current"}
          title={`The ${BOARD_SIZE} speakers who spoke most recently`}
          onClick={() => updateView({ speakers: { mode: "current" } })}
        >
          Current Board
        </Button>
        <Button
          variant="outline"
          className="flex-auto sm:flex-none"
          aria-pressed={mode === "all"}
          onClick={() => updateView({ speakers: { mode: "all" } })}
        >
          All speakers
        </Button>
      </div>
      <details>
        <summary className="cursor-pointer py-2 text-sm sm:py-0">
          Choose speakers ({selected === "all" ? "all" : selected.length} selected)
        </summary>
        <ul className="mt-2 max-h-64 overflow-y-auto pl-1">
          {ranking.map((name) => (
            <li key={name}>
              <label className={CHECK}>
                <input
                  type="checkbox"
                  className="m-0.75"
                  checked={selectedNames.includes(name)}
                  onChange={() => toggle(name)}
                />
                {name}
                <span className="ml-auto pl-4 text-muted-foreground">{countByName.get(name)}</span>
              </label>
            </li>
          ))}
        </ul>
      </details>
    </fieldset>
  );
}
