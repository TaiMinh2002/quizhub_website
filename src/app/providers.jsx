import { useLanguage } from '../features/language/useLanguage'
import { AuthProvider } from '../features/auth/AuthProvider'
import { useEffect } from 'react'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './queryClient'
import { useThemeStore } from '../stores/themeStore'
export function Providers({ children }) {
  const language = useLanguage((state) => state.language)
  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'vi'
  }, [language])
  const theme = useThemeStore((state) => state.theme)
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === 'system' ? (media.matches ? 'dark' : 'light') : theme
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  )
}
