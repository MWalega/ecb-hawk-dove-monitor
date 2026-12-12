import { Link, Route, Routes } from "react-router";
import styles from "./App.module.css";
import { StatusMessage } from "./components/StatusMessage";
import { SpeechesPage } from "./pages/SpeechesPage";

function App() {
  return (
    <>
      <header className={styles.header}>
        <Link to="/">ECB Hawk/Dove Monitor</Link>
      </header>
      <main className={styles.main}>
        <Routes>
          <Route path="/" element={<SpeechesPage />} />
          <Route path="*" element={<StatusMessage kind="error" message="Page not found." />} />
        </Routes>
      </main>
    </>
  );
}

export default App;
