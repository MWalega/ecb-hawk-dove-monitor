import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import type { ThemePreference } from "../theme/theme";
import { setThemePreference } from "../theme/themeStore";
import { useTheme } from "../theme/useTheme";
import { Button } from "./ui/button";

const OPTIONS: { value: ThemePreference; label: string; Icon: typeof SunIcon }[] = [
  { value: "system", label: "System theme", Icon: MonitorIcon },
  { value: "light", label: "Light theme", Icon: SunIcon },
  { value: "dark", label: "Dark theme", Icon: MoonIcon },
];

/** Three buttons, so the user can also go back to following the system. */
export function ThemeToggle() {
  const { preference } = useTheme();
  return (
    <div role="group" aria-label="Theme" className="flex gap-1">
      {OPTIONS.map(({ value, label, Icon }) => (
        <Button
          key={value}
          variant="outline"
          size="icon"
          aria-label={label}
          title={label}
          aria-pressed={preference === value}
          onClick={() => setThemePreference(value)}
        >
          <Icon />
        </Button>
      ))}
    </div>
  );
}
