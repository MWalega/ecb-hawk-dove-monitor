import type { ECElementEvent } from "echarts";
import { useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import { seriesPath, speechTimelinePath } from "../api/client";
import type { SeriesObservationsResponse, SpeakerSummary, SpeechTimelineItem } from "../api/types";
import { DashboardControls } from "../components/DashboardControls";
import { EChart } from "../components/EChart";
import { StatusMessage } from "../components/StatusMessage";
import { buildChartInput, type DashboardData } from "../dashboard/chartInput";
import { buildChartOption, chartHeight, type SpeechDatum } from "../dashboard/chartOption";
import { SERIES } from "../dashboard/series";
import { readDashboardTheme } from "../dashboard/theme";
import { useDashboardView, type UpdateView } from "../dashboard/useDashboardView";
import type { DashboardView } from "../dashboard/view";
import { useApi, type ApiState } from "../hooks/useApi";
import { PHONE_QUERY, useMediaQuery } from "../hooks/useMediaQuery";
import { useTheme } from "../theme/useTheme";
import { formatDate } from "../utils/formatDate";
import { toIsoDate } from "../utils/isoDate";
import type { SpeechLinkState } from "./SpeechDetailPage";

export function DashboardPage() {
  const [view, updateView] = useDashboardView();

  // The whole history is fetched once; changing the range or speakers only filters it here.
  const hicp = useApi<SeriesObservationsResponse>(seriesPath(SERIES.hicp.key));
  const dfr = useApi<SeriesObservationsResponse>(
    seriesPath(SERIES.dfr.key, { changes_only: SERIES.dfr.changesOnly }),
  );
  const speeches = useApi<SpeechTimelineItem[]>(speechTimelinePath());
  const speakers = useApi<SpeakerSummary[]>("/speakers");

  const data = useMemo((): DashboardData | null => {
    if (
      hicp.status !== "success" ||
      dfr.status !== "success" ||
      speeches.status !== "success" ||
      speakers.status !== "success"
    ) {
      return null;
    }
    return {
      series: { hicp: hicp.data, dfr: dfr.data },
      speeches: speeches.data,
      speakers: speakers.data,
    };
  }, [hicp, dfr, speeches, speakers]);

  const failed = [hicp, dfr, speeches, speakers].find(
    (state): state is Extract<ApiState<unknown>, { status: "error" }> => state.status === "error",
  );

  return (
    <>
      <h1>Inflation, policy rate and ECB speeches</h1>
      {failed && <StatusMessage kind="error" message={failed.message} />}
      {!failed && data === null && <StatusMessage message="Loading data…" />}
      {data !== null && <Dashboard view={view} updateView={updateView} data={data} />}
    </>
  );
}

interface DashboardProps {
  view: DashboardView;
  updateView: UpdateView;
  data: DashboardData;
}

function Dashboard({ view, updateView, data }: DashboardProps) {
  const navigate = useNavigate();
  const location = useLocation();

  // New colours after a theme change, which also redraws the chart.
  const { resolved } = useTheme();
  const theme = useMemo(() => readDashboardTheme(resolved), [resolved]);
  const input = useMemo(() => buildChartInput(view, data, theme), [view, data, theme]);
  const compact = useMediaQuery(PHONE_QUERY);
  const option = useMemo(() => buildChartOption(input, compact), [input, compact]);

  const openSpeech = useCallback(
    (event: ECElementEvent) => {
      const datum = event.data as SpeechDatum | undefined;
      if (!datum?.speech) {
        return; // A click on a line, not on a speech marker.
      }
      const state: SpeechLinkState = {
        backTo: location.pathname + location.search,
        backLabel: "Back to chart",
      };
      navigate(`/speeches/${datum.speech.id}`, { state });
    },
    [navigate, location],
  );

  const speechCount = new Set(input.lanes.flatMap((lane) => lane.speeches.map((s) => s.id))).size;
  const summary =
    `${speechCount} speeches from ${formatDate(input.xRange.min)} ` +
    `to ${formatDate(input.xRange.max)}`;

  return (
    <>
      <DashboardControls
        view={view}
        updateView={updateView}
        speakers={data.speakers}
        seriesColors={theme.series}
        today={toIsoDate(new Date())}
      />
      <EChart
        option={option}
        height={chartHeight(input.lanes.length, compact)}
        onClick={openSpeech}
        ariaLabel={`Chart of ${input.series.map((s) => s.label).join(" and ")}, with ${summary}.`}
      />
      <p>{summary}. Hover a marker for details, click or tap it to read the speech.</p>
    </>
  );
}
