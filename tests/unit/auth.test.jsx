import 'fake-indexeddb/auto'
import { StrictMode } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import {
  QueryClient,
  QueryClientProvider,
  QueryObserver,
} from '@tanstack/react-query'
import { AuthContext, useAuth } from '../../src/features/auth/authContext'
import { RequireAuth } from '../../src/features/auth/RequireAuth'
import { AuthProvider } from '../../src/features/auth/AuthProvider'
import { safeReturnTo } from '../../src/features/auth/redirect'
import CallbackPage from '../../src/features/auth/CallbackPage'
import LoginPage from '../../src/features/auth/LoginPage'
import RegisterPage from '../../src/features/auth/RegisterPage'
import { examPending, pendingEpoch } from '../../src/lib/examPending'
vi.mock('../../src/lib/env', () => ({ env: { configured: true } }))
const mocks = vi.hoisted(() => ({
  callback: null,
  rpc: vi.fn(),
  signOut: vi.fn(),
  passwordLogin: vi.fn(),
  signUp: vi.fn(),
  exchange: vi.fn(),
  unsubscribe: vi.fn(),
}))
vi.mock('../../src/lib/supabase', () => ({
  supabase: {
    rpc: mocks.rpc,
    auth: {
      onAuthStateChange: (callback) => {
        mocks.callback = callback
        return { data: { subscription: { unsubscribe: mocks.unsubscribe } } }
      },
      signOut: mocks.signOut,
      signInWithPassword: mocks.passwordLogin,
      signUp: mocks.signUp,
      exchangeCodeForSession: mocks.exchange,
    },
  },
}))
beforeEach(() => {
  vi.clearAllMocks()
  window.history.replaceState(null, '', '/')
})
describe('safe OAuth return path', () => {
  it.each([
    'https://evil.test',
    '//evil.test',
    '/\\evil.test',
    '/%2f%2fevil.test',
    'javascript:alert(1)',
    '/login',
    '/register',
    '/forgot-password',
    '/auth/callback',
    '/\nevil',
  ])('rejects %s', (path) => {
    expect(safeReturnTo(path)).toBe('/dashboard')
  })
  it('preserves a relative destination', () => {
    expect(safeReturnTo('/profile?tab=info')).toBe('/profile?tab=info')
  })
})
function guard(value, roles) {
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route element={<RequireAuth roles={roles} />}>
            <Route path="/private" element={<p>Private content</p>} />
          </Route>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/403" element={<p>Forbidden page</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}
it('redirects guests, rejects members on admin routes, and blocks suspended users', () => {
  const first = guard({ session: null, loading: false })
  expect(screen.getByText('Login page')).toBeInTheDocument()
  first.unmount()
  const second = guard(
    { session: {}, profile: { role: 'member', status: 'active' } },
    ['admin'],
  )
  expect(screen.getByText('Forbidden page')).toBeInTheDocument()
  second.unmount()
  guard({ session: {}, profile: { role: 'admin', status: 'suspended' } })
  expect(screen.getByText('Tài khoản bị tạm khóa')).toBeInTheDocument()
  expect(screen.queryByText('Private content')).not.toBeInTheDocument()
})
it('shows setup/profile failures without granting access', () => {
  guard({
    session: {},
    error: { message: 'PROFILE_MISSING' },
    refreshProfile: vi.fn(),
  })
  expect(screen.getByRole('alert')).toHaveTextContent('Chưa tìm thấy hồ sơ')
  expect(screen.queryByText('Private content')).not.toBeInTheDocument()
})
function Probe() {
  const auth = useAuth()
  return (
    <>
      <p>{auth.profile?.display_name || 'No profile'}</p>
      <button onClick={auth.signOut}>Logout</button>
    </>
  )
}
it('clears cache on account changes, ignores late profiles and clears on logout', async () => {
  const client = new QueryClient()
  let resolveA
  mocks.rpc
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveA = resolve
        }),
    )
    .mockResolvedValueOnce({
      data: { id: 'B', display_name: 'User B', status: 'active' },
      error: null,
    })
  mocks.signOut.mockResolvedValue({ error: null })
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  )
  client.setQueryData(['private', 'A'], 'secret')
  act(() => mocks.callback('SIGNED_IN', { user: { id: 'A' } }))
  expect(client.getQueryData(['private', 'A'])).toBeUndefined()
  await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(1))
  const detailKey = ['quiz-detail', 'quiz-1', 'A']
  const detail = new QueryObserver(client, {
    queryKey: detailKey,
    queryFn: async () => ({ remaining_attempts: 1 }),
    initialData: { remaining_attempts: 1 },
    staleTime: Infinity,
  })
  const unsubscribe = detail.subscribe(() => {})
  expect(client.getQueryData(detailKey)).toEqual({ remaining_attempts: 1 })
  act(() => mocks.callback('SIGNED_IN', { user: { id: 'B' } }))
  expect(client.getQueryData(detailKey)).toBeUndefined()
  unsubscribe()
  await screen.findByText('User B')
  await act(async () =>
    resolveA({ data: { id: 'A', display_name: 'User A' }, error: null }),
  )
  expect(screen.queryByText('User A')).not.toBeInTheDocument()
  client.setQueryData(['private', 'B'], 'secret')
  fireEvent.click(screen.getByText('Logout'))
  await screen.findByText('No profile')
  expect(client.getQueryData(['private', 'B'])).toBeUndefined()
})
it('retains pending answers through a failed refresh for the same user, but clears them on logout or account switch', async () => {
  const client = new QueryClient()
  const user = { user: { id: 'draft-owner' } }
  const other = { user: { id: 'different-account' } }
  const attemptId = 'attempt-with-pending-answers'
  const record = {
    key: [user.user.id, attemptId, 'tab'],
    userId: user.user.id,
    attemptId,
    changes: [{ response: { text: 'pending' } }],
  }
  const saved = () => examPending.load(user.user.id, attemptId)
  const put = () => examPending.put(record, pendingEpoch(user.user.id))
  mocks.rpc.mockResolvedValue({
    data: { display_name: 'Signed in', status: 'active' },
    error: null,
  })
  mocks.signOut.mockImplementation(async () => {
    mocks.callback('SIGNED_OUT', null)
    return { error: null }
  })
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  )
  act(() => mocks.callback('SIGNED_IN', user))
  await screen.findByText('Signed in')
  await put()
  const epoch = pendingEpoch(user.user.id)
  act(() => mocks.callback('SIGNED_OUT', null))
  await screen.findByText('No profile')
  await examPending.put({ ...record, changes: [] }, epoch)
  expect(await saved()).toEqual([record])
  act(() => mocks.callback('SIGNED_IN', user))
  await screen.findByText('Signed in')
  expect(await saved()).toEqual([record])

  fireEvent.click(screen.getByText('Logout'))
  await waitFor(async () => expect(await saved()).toEqual([]))

  act(() => mocks.callback('SIGNED_IN', user))
  await screen.findByText('Signed in')
  await put()
  act(() => mocks.callback('SIGNED_OUT', null))
  await screen.findByText('No profile')
  act(() => mocks.callback('SIGNED_IN', other))
  await waitFor(async () => expect(await saved()).toEqual([]))
})
it('exchanges callback code only once in StrictMode and restores a safe route', async () => {
  window.history.replaceState(
    null,
    '',
    '/auth/callback?code=test-once&returnTo=//evil.test',
  )
  mocks.exchange.mockResolvedValue({ data: {}, error: null })
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/auth/callback']}>
        <Routes>
          <Route path="/auth/callback" element={<CallbackPage />} />
          <Route path="/dashboard" element={<p>Safe dashboard</p>} />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  )
  await screen.findByText('Safe dashboard')
  expect(mocks.exchange).toHaveBeenCalledTimes(1)
})
it('clears callback code and displays a recoverable error on failed exchange', async () => {
  window.history.replaceState(
    null,
    '',
    '/auth/callback?code=expired&returnTo=/profile',
  )
  mocks.exchange.mockResolvedValue({ error: new Error('expired') })
  render(
    <MemoryRouter>
      <CallbackPage />
    </MemoryRouter>,
  )
  await screen.findByRole('alert')
  expect(window.location.search).toBe('')
  expect(
    screen.getByRole('link', { name: 'Đăng nhập lại' }),
  ).toBeInTheDocument()
})

it('preserves the current profile and cache while refreshing a token for the same user', async () => {
  const client = new QueryClient()
  mocks.rpc.mockResolvedValueOnce({
    data: { id: 'A', display_name: 'User A', status: 'active' },
    error: null,
  })
  let finish
  mocks.rpc.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  )
  act(() => mocks.callback('SIGNED_IN', { user: { id: 'A' } }))
  await screen.findByText('User A')
  client.setQueryData(['current-form'], 'draft')
  act(() => mocks.callback('TOKEN_REFRESHED', { user: { id: 'A' } }))
  expect(screen.getByText('User A')).toBeInTheDocument()
  expect(client.getQueryData(['current-form'])).toBe('draft')
  await waitFor(() => expect(mocks.rpc).toHaveBeenCalledTimes(2))
  await act(async () =>
    finish({
      data: { id: 'A', display_name: 'User A', status: 'active' },
      error: null,
    }),
  )
})
it('clears privileged caches when the same user loses a role on profile refresh', async () => {
  const client = new QueryClient()
  mocks.rpc
    .mockResolvedValueOnce({
      data: {
        id: 'A',
        display_name: 'User A',
        role: 'moderator',
        status: 'active',
      },
      error: null,
    })
    .mockResolvedValueOnce({
      data: {
        id: 'A',
        display_name: 'User A',
        role: 'member',
        status: 'active',
      },
      error: null,
    })
  render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  )
  act(() => mocks.callback('SIGNED_IN', { user: { id: 'A' } }))
  await screen.findByText('User A')
  client.setQueryData(['moderation', 'A'], 'private queue')
  act(() => mocks.callback('TOKEN_REFRESHED', { user: { id: 'A' } }))
  await waitFor(() =>
    expect(client.getQueryData(['moderation', 'A'])).toBeUndefined(),
  )
})

it('uses Supabase password login, trims email and preserves password whitespace', async () => {
  mocks.passwordLogin.mockResolvedValue({ error: null })
  function PasswordProbe() {
    const auth = useAuth()
    return (
      <button onClick={() => auth.signIn(' user@example.test ', ' password ')}>
        Login
      </button>
    )
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <PasswordProbe />
      </AuthProvider>
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByText('Login'))
  await waitFor(() =>
    expect(mocks.passwordLogin).toHaveBeenCalledWith({
      email: 'user@example.test',
      password: ' password ',
    }),
  )
})
it('shows password failures, clears the password and blocks duplicate pending submissions', async () => {
  let rejectLogin
  const signIn = vi.fn(
    () =>
      new Promise((resolve, reject) => {
        rejectLogin = reject
      }),
  )
  render(
    <AuthContext.Provider value={{ loading: false, session: null, signIn }}>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'member@example.test' },
  })
  fireEvent.change(screen.getByLabelText('Mật khẩu'), {
    target: { value: 'wrong-password' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập bằng email' }))
  expect(screen.getByRole('button', { name: 'Đang đăng nhập…' })).toBeDisabled()
  expect(signIn).toHaveBeenCalledTimes(1)
  await act(async () => rejectLogin({ code: 'invalid_credentials' }))
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Email hoặc mật khẩu không đúng.',
  )
  expect(screen.getByLabelText('Mật khẩu')).toHaveValue('')
  expect(screen.getByLabelText('Email')).toHaveValue('member@example.test')
  expect(
    screen.queryByRole('button', { name: /Google/ }),
  ).not.toBeInTheDocument()
})
it('restores a safe destination after password login creates a session', async () => {
  render(
    <AuthContext.Provider
      value={{ loading: false, session: { user: { id: 'member' } } }}
    >
      <MemoryRouter initialEntries={['/login?returnTo=%2Fprofile']}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/profile" element={<p>Member profile</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  await screen.findByText('Member profile')
})

it('registers with only display-name metadata and a safe confirmation callback', async () => {
  mocks.signUp.mockResolvedValue({ data: { session: null }, error: null })
  function SignupProbe() {
    const auth = useAuth()
    return (
      <button
        onClick={() =>
          auth.signUp(
            ' Member ',
            ' member@example.test ',
            ' password ',
            '//evil.test',
          )
        }
      >
        Signup probe
      </button>
    )
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <SignupProbe />
      </AuthProvider>
    </QueryClientProvider>,
  )
  fireEvent.click(screen.getByText('Signup probe'))
  await waitFor(() =>
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: 'member@example.test',
      password: ' password ',
      options: {
        data: { full_name: 'Member' },
        emailRedirectTo: `${window.location.origin}/auth/callback?returnTo=%2Fdashboard`,
      },
    }),
  )
})
function registerForm(signUp) {
  return render(
    <AuthContext.Provider value={{ loading: false, session: null, signUp }}>
      <MemoryRouter initialEntries={['/register?returnTo=%2Fprofile']}>
        <RegisterPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}
function fillRegistration(confirm = 'long-password') {
  fireEvent.change(screen.getByLabelText('Tên hiển thị'), {
    target: { value: 'Member' },
  })
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'member@example.test' },
  })
  fireEvent.change(screen.getByLabelText('Mật khẩu', { exact: true }), {
    target: { value: 'long-password' },
  })
  fireEvent.change(screen.getByLabelText('Xác nhận mật khẩu'), {
    target: { value: confirm },
  })
}
it('rejects mismatched passwords without calling signup', () => {
  const signUp = vi.fn()
  registerForm(signUp)
  fillRegistration('different-password')
  fireEvent.click(
    screen.getByRole('button', { name: 'Tạo tài khoản', exact: true }),
  )
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Mật khẩu xác nhận chưa khớp.',
  )
  expect(signUp).not.toHaveBeenCalled()
})
it('waits for confirmation without granting a session, and prevents duplicate requests', async () => {
  let finish
  const signUp = vi.fn(
    () =>
      new Promise((resolve) => {
        finish = resolve
      }),
  )
  registerForm(signUp)
  fillRegistration()
  const button = screen.getByRole('button', {
    name: 'Tạo tài khoản',
    exact: true,
  })
  fireEvent.click(button)
  fireEvent.click(button)
  expect(signUp).toHaveBeenCalledTimes(1)
  await act(async () => finish({ session: null }))
  expect(screen.getByRole('status')).toHaveTextContent('Nếu cần xác nhận email')
  expect(
    screen.getByRole('link', { name: 'Đến trang đăng nhập' }),
  ).toHaveAttribute('href', '/login?returnTo=%2Fprofile')
  expect(
    screen.queryByLabelText('Mật khẩu', { exact: true }),
  ).not.toBeInTheDocument()
})
it('shows signup policy errors, clears both passwords and permits retry', async () => {
  const signUp = vi.fn().mockRejectedValue({ code: 'signup_disabled' })
  registerForm(signUp)
  fillRegistration()
  fireEvent.click(
    screen.getByRole('button', { name: 'Tạo tài khoản', exact: true }),
  )
  await screen.findByRole('alert')
  expect(screen.getByRole('alert')).toHaveTextContent('Đăng ký đang tạm đóng')
  expect(screen.getByLabelText('Mật khẩu', { exact: true })).toHaveValue('')
  expect(screen.getByLabelText('Xác nhận mật khẩu')).toHaveValue('')
  expect(
    screen.getByRole('button', { name: 'Tạo tài khoản', exact: true }),
  ).toBeEnabled()
})
