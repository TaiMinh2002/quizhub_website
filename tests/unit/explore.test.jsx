import { MemoryRouter } from 'react-router-dom'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { expect, it, vi } from 'vitest'
import ExplorePage from '../../src/features/catalog/ExplorePage'
// This case intentionally represents missing config, regardless of the developer's .env.local.
vi.mock('../../src/lib/env', () => ({ env: { configured: false } }))
it('shows an honest unavailable state without fabricated quizzes when unconfigured', () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ExplorePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  expect(screen.getByText('Nội dung chưa sẵn sàng')).toBeInTheDocument()
  expect(screen.queryByText(/điểm trung bình/i)).not.toBeInTheDocument()
})
