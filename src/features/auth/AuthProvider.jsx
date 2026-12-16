import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { AuthContext } from './authContext'
import { clearExamUser } from '../../lib/examPending'
import { safeReturnTo } from './redirect'

function clearSessionCache(client) {
  // Removing a mounted catalog query during session restore strands its loading UI.
  client.removeQueries({
    predicate: (query) =>
      !query.isActive() ||
      !['taxonomy', 'public-quizzes'].includes(query.queryKey[0]),
  })
  client.getMutationCache().clear()
}

export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState({
    session: null,
    profile: null,
    loading: Boolean(supabase),
    error: null,
  })
  const generation = useRef(0)
  const currentSession = useRef(null)
  const access = useRef(null)
  const loadProfile = useCallback(
    async (session, version) => {
      if (!session) {
        setState({ session: null, profile: null, loading: false, error: null })
        return
      }
      let data, error
      try {
        ;({ data, error } = await supabase.rpc('get_my_profile'))
      } catch (failure) {
        error = failure
      }
      if (version !== generation.current) return
      if (!error && data) {
        const next = `${session.user.id}:${data.role}:${data.status}`
        if (access.current && access.current !== next) {
          clearSessionCache(queryClient)
          if (data.status !== 'active')
            void clearExamUser(session.user.id).catch(() => {})
        }
        access.current = next
      }
      setState({ session, profile: error ? null : data, loading: false, error })
    },
    [queryClient],
  )
  const invalidate = useCallback(() => {
    generation.current++
  }, [])
  useEffect(() => {
    if (!supabase) return
    let alive = true
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return
      const version = ++generation.current
      const identityChanged =
        currentSession.current?.user.id !== session?.user.id
      const previousUser = currentSession.current?.user.id
      if (identityChanged && previousUser)
        void clearExamUser(previousUser).catch(() => {})
      currentSession.current = session
      // Clear private data immediately on identity changes, not token refreshes.
      if (identityChanged || _event === 'SIGNED_OUT')
        clearSessionCache(queryClient)
      setState((previous) => ({
        session,
        profile: identityChanged || !session ? null : previous.profile,
        loading: Boolean(session) && (identityChanged || !previous.profile),
        error: null,
      }))
      // Do not await Supabase calls inside the auth event callback.
      setTimeout(() => {
        if (alive && version === generation.current)
          void loadProfile(session, version)
      }, 0)
    })
    return () => {
      alive = false
      invalidate()
      subscription.unsubscribe()
    }
  }, [queryClient, loadProfile, invalidate])
  useEffect(() => {
    function focus() {
      const session = currentSession.current
      if (session) void loadProfile(session, ++generation.current)
    }
    window.addEventListener('focus', focus)
    return () => window.removeEventListener('focus', focus)
  }, [loadProfile])
  async function refreshProfile() {
    const session = currentSession.current
    const version = ++generation.current
    setState((previous) => ({
      ...previous,
      loading: !previous.profile,
      error: null,
    }))
    await loadProfile(session, version)
  }
  async function signIn(email, password) {
    if (!supabase) throw new Error('CONFIG_REQUIRED')
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) throw error
  }
  async function signOut() {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) throw error
    generation.current++
    const previousUser = currentSession.current?.user.id
    if (previousUser) void clearExamUser(previousUser).catch(() => {})
    currentSession.current = null
    clearSessionCache(queryClient)
    setState({ session: null, profile: null, loading: false, error: null })
  }
  async function signUp(displayName, email, password, returnTo) {
    if (!supabase) throw new Error('CONFIG_REQUIRED')
    const callback = new URL('/auth/callback', window.location.origin)
    callback.searchParams.set('returnTo', safeReturnTo(returnTo))
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: displayName.trim() },
        emailRedirectTo: callback.href,
      },
    })
    if (error) throw error
    return data
  }
  return (
    <AuthContext.Provider
      value={{ ...state, signIn, signUp, signOut, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  )
}
