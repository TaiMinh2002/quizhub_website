import { useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/authContext'
import { rpc } from '../../lib/rpc'
import { errorMessage } from '../../lib/errors'
export function useModerationQuery(name, params = {}, enabled = true) {
  const { profile } = useAuth()
  return useQuery({
    queryKey: ['moderation', profile.id, name, params],
    queryFn: () => rpc(name, params),
    enabled,
    staleTime: 0,
    refetchOnWindowFocus: true,
  })
}
export function useModerationAction() {
  const client = useQueryClient(),
    pending = useRef(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  async function run(name, params) {
    if (pending.current) return { ok: false, code: 'ACTION_PENDING' }
    pending.current = true
    setBusy(true)
    setMessage('')
    try {
      const data = await rpc(name, params)
      await client.invalidateQueries()
      setMessage('Đã cập nhật và ghi nhật ký.')
      return { ok: true, data }
    } catch (e) {
      if (e?.message === 'REVISION_CONFLICT') {
        await client.invalidateQueries({ queryKey: ['moderation'] })
        setMessage(
          'Nội dung đã được người khác xử lý. Hãy xem trạng thái mới và xác nhận lại quyết định.',
        )
      } else setMessage(errorMessage(e))
      return { ok: false, code: e?.message }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return { run, busy, message, setMessage }
}
