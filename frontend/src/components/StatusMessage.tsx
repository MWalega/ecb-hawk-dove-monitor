interface StatusMessageProps {
  message: string;
  kind?: "info" | "error";
}

const KIND_CLASSES = {
  info: "text-muted-foreground",
  error: "bg-destructive-background text-destructive",
};

/** Shown instead of content: loading, error, or nothing found. */
export function StatusMessage({ message, kind = "info" }: StatusMessageProps) {
  return (
    <p
      className={`rounded-lg p-4 ${KIND_CLASSES[kind]}`}
      role={kind === "error" ? "alert" : "status"}
    >
      {message}
    </p>
  );
}
