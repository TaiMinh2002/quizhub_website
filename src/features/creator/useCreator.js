import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { errorMessage } from '../../lib/errors'
import { rpc } from '../../lib/rpc'
export function useCreatorQuery(key, name, params, enabled = true) {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['creator', profile.id, ...key],
    queryFn: () => rpc(name, params),
    enabled,
  })
}
export function useCreatorAction() {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function run(task) {
    if (busy) return { ok: false }
    setBusy(true)
    setMessage('')
    try {
      const data = await task()
      await client.invalidateQueries({ queryKey: ['creator'] })
      await client.invalidateQueries({ queryKey: ['public-quizzes'] })
      return { ok: true, data }
    } catch (error) {
      setMessage(errorMessage(error))
      return { ok: false }
    } finally {
      setBusy(false)
    }
  }
  return { busy, message, setMessage, run }
}
