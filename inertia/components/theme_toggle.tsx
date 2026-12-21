import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'
import { currentTheme, subscribeTheme, toggleTheme } from '~/lib/theme'

export default function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeTheme, currentTheme)
  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      className="iconbtn"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      <Sun size={16} className={`themetoggle__icon ${isDark ? 'themetoggle__icon--on' : ''}`} />
      <Moon size={16} className={`themetoggle__icon ${isDark ? '' : 'themetoggle__icon--on'}`} />
    </button>
  )
}
