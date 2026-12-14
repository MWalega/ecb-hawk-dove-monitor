import { useSearchParams } from "react-router";
import { speechesPath } from "../api/client";
import type { SpeakerSummary, SpeechListResponse } from "../api/types";
import { Pagination } from "../components/Pagination";
import { SpeechFilters, type Filters } from "../components/SpeechFilters";
import { SpeechList } from "../components/SpeechList";
import { StatusMessage } from "../components/StatusMessage";
import { useApi, type ApiState } from "../hooks/useApi";

const PAGE_SIZE = 20;

function readFilters(params: URLSearchParams): Filters {
  return {
    speaker: params.get("speaker") ?? "",
    date_from: params.get("date_from") ?? "",
    date_to: params.get("date_to") ?? "",
    q: params.get("q") ?? "",
  };
}

function readPage(params: URLSearchParams): number {
  const page = Number(params.get("page"));
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

export function SpeechesPage() {
  // Filters and page live in the URL, so Back, refresh and shared links work.
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readFilters(searchParams);
  const page = readPage(searchParams);

  const speakers = useApi<SpeakerSummary[]>("/speakers");
  const speeches = useApi<SpeechListResponse>(
    speechesPath({ ...filters, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
  );

  function applyFilters(next: Filters) {
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(next)) {
      if (value.trim()) {
        params.set(name, value.trim());
      }
    }
    setSearchParams(params); // No "page" here: new filters start from page 1.
  }

  function changePage(nextPage: number) {
    const params = new URLSearchParams(searchParams);
    params.set("page", String(nextPage));
    setSearchParams(params);
  }

  return (
    <>
      <h1>Speeches</h1>
      <SpeechFilters
        // A new key recreates the form, so its fields follow the URL (e.g. after Back).
        key={JSON.stringify(filters)}
        applied={filters}
        speakers={speakers.status === "success" ? speakers.data : []}
        onApply={applyFilters}
      />
      {speakers.status === "error" && (
        <StatusMessage kind="error" message={`Speaker list: ${speakers.message}`} />
      )}
      <SpeechResults speeches={speeches} page={page} onPageChange={changePage} />
    </>
  );
}

interface SpeechResultsProps {
  speeches: ApiState<SpeechListResponse>;
  page: number;
  onPageChange: (page: number) => void;
}

function SpeechResults({ speeches, page, onPageChange }: SpeechResultsProps) {
  if (speeches.status === "loading") {
    return <StatusMessage message="Loading speeches…" />;
  }
  if (speeches.status === "error") {
    return <StatusMessage kind="error" message={speeches.message} />;
  }

  const { results, total } = speeches.data;
  if (total === 0) {
    return <StatusMessage message="No speeches match these filters." />;
  }
  return (
    <>
      <p>{total} speeches found</p>
      <SpeechList speeches={results} />
      <Pagination
        page={page}
        totalPages={Math.ceil(total / PAGE_SIZE)}
        onPageChange={onPageChange}
      />
    </>
  );
}
