import { create } from 'zustand'
function savedTheme() {
  try {
    return localStorage.getItem('quizhub-theme') || 'system'
  } catch {
    return 'system'
  }
}
export const useThemeStore = create((set) => ({
  theme: savedTheme(),
  setTheme: (theme) => {
    try {
      localStorage.setItem('quizhub-theme', theme)
    } catch {
      /* Storage may be disabled. */
    }
    set({ theme })
  },
}))
