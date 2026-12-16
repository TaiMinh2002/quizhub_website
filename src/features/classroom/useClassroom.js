import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { classroomRpc } from './api'
import { errorMessage } from '../../lib/errors'
export function useClassroomQuery(
  name,
  params = {},
  enabled = true,
  placeholderData,
) {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['classroom', profile.id, name, params],
    queryFn: () => classroomRpc(name, params),
    enabled,
    placeholderData,
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
}
export function useClassroomAction() {
  const client = useQueryClient(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  async function run(name, params) {
    if (busy) return { ok: false }
    setBusy(true)
    setMessage('')
    try {
      const data = await classroomRpc(name, params)
      if (data?.ok === false) throw new Error(data.error)
      await Promise.all([
        client.invalidateQueries({ queryKey: ['classroom'] }),
        client.invalidateQueries({ queryKey: ['attempt-history'] }),
        client.invalidateQueries({ queryKey: ['community'] }),
      ])
      setMessage('Đã lưu.')
      return { ok: true, data }
    } catch (error) {
      setMessage(errorMessage(error))
      return { ok: false, error }
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, message, setMessage }
}

// Search and sorting cover the entire class (100 retained assignments, 50 per RPC).
export function useClassAssignments(classId) {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['classroom', profile.id, 'list_class_assignments', classId],
    queryFn: async () => {
      const load = (offset) =>
        classroomRpc('list_class_assignments', {
          p_class_id: classId,
          p_limit: 50,
          p_offset: offset,
        })
      const first = await load(0)
      return first.length === 50 ? first.concat(await load(50)) : first
    },
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
}
