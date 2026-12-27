import { Link, NavLink, Route, Routes } from "react-router";
import styles from "./App.module.css";
import { StatusMessage } from "./components/StatusMessage";
import { DashboardPage } from "./pages/DashboardPage";
import { SpeechDetailPage } from "./pages/SpeechDetailPage";
import { SpeechesPage } from "./pages/SpeechesPage";

/** NavLink passes isActive, so the current tab can look different. */
function tabClass({ isActive }: { isActive: boolean }): string {
  return isActive ? `${styles.tab} ${styles.activeTab}` : styles.tab;
}

function App() {
  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.brand}>
          ECB Hawk/Dove Monitor
        </Link>
        <nav className={styles.nav}>
          {/* "end": only exactly "/" counts as the chart tab, not every path below it. */}
          <NavLink to="/" end className={tabClass}>
            Chart
          </NavLink>
          <NavLink to="/speeches" className={tabClass}>
            Speeches
          </NavLink>
        </nav>
      </header>
      <main className={styles.main}>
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
