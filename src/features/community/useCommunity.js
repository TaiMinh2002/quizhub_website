import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
export function useCommunityQuery(name, params = {}, enabled = true) {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['community', profile?.id || 'guest', name, params],
    queryFn: () => rpc(name, params),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
}
export function useCommunityAction() {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  async function run(name, params) {
    if (busy) return false
    setBusy(true)
    setMessage('')
    try {
      await rpc(name, params)
      await client.invalidateQueries({ queryKey: ['community'] })
      setMessage('Đã lưu.')
      return true
    } catch (error) {
      setMessage(errorMessage(error))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, message }
}
