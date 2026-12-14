import styles from "./StatusMessage.module.css";

interface StatusMessageProps {
  message: string;
  kind?: "info" | "error";
}

/** Shown instead of content: loading, error, or nothing found. */
export function StatusMessage({ message, kind = "info" }: StatusMessageProps) {
  return (
    <p className={styles[kind]} role={kind === "error" ? "alert" : "status"}>
      {message}
    </p>
  );
}
