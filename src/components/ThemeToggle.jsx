import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

/**
 * Theme toggle button — Sun/Moon icon
 * Place in Sidebar header or page header
 */
export default function ThemeToggle({ className = "" }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      title={isDark ? "ღია თემა" : "მუქი თემა"}
      aria-label={isDark ? "ღია თემაზე გადასვლა" : "მუქი თემაზე გადასვლა"}
      className={`
        relative h-9 w-9 rounded-xl
        bg-card border border-border
        hover:bg-surface hover:border-border-strong
        text-muted-foreground hover:text-foreground
        flex items-center justify-center
        transition-all
        ${className}
      `}
    >
      {/* Sun (light) */}
      <Sun
        size={16}
        className={`absolute transition-all duration-300 ${
          isDark ? "scale-0 opacity-0 rotate-90" : "scale-100 opacity-100 rotate-0"
        }`}
      />
      {/* Moon (dark) */}
      <Moon
        size={16}
        className={`absolute transition-all duration-300 ${
          isDark ? "scale-100 opacity-100 rotate-0" : "scale-0 opacity-0 -rotate-90"
        }`}
      />
    </button>
  );
}