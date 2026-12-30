import { Link, NavLink, Route, Routes } from "react-router";
import { StatusMessage } from "./components/StatusMessage";
import { ThemeToggle } from "./components/ThemeToggle";
import { DashboardPage } from "./pages/DashboardPage";
import { SpeechDetailPage } from "./pages/SpeechDetailPage";
import { SpeechesPage } from "./pages/SpeechesPage";

/** NavLink passes isActive, so the current tab can look different. */
function tabClass({ isActive }: { isActive: boolean }): string {
  const colors = isActive
    ? "border-primary text-foreground"
    : "border-transparent text-muted-foreground";
  return `border-b-2 px-1 py-4 no-underline ${colors}`;
}

function App() {
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-6 border-b border-border px-4 sm:px-6">
        <Link to="/" className="pt-4 pb-1 font-semibold text-inherit no-underline sm:pb-4">
          ECB Hawk/Dove Monitor
        </Link>
        <nav className="flex gap-4">
          {/* "end": only exactly "/" counts as the chart tab, not every path below it. */}
          <NavLink to="/" end className={tabClass}>
            Chart
          </NavLink>
          <NavLink to="/speeches" className={tabClass}>
            Speeches
          </NavLink>
        </nav>
        {/* ml-auto: pushed to the right edge. */}
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </header>
      {/* max-w-300 = 75rem: 72rem of content + 2 × 1.5rem of padding. */}
      <main className="mx-auto max-w-300 p-4 sm:p-6">
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/speeches" element={<SpeechesPage />} />
          <Route path="/speeches/:id" element={<SpeechDetailPage />} />
          <Route path="*" element={<StatusMessage kind="error" message="Page not found." />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
