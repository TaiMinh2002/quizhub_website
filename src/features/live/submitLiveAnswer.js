import { rpc } from '../../lib/rpc'
import { supabase } from '../../lib/supabase'

export async function submitLiveAnswer(params, room) {
  const elapsed = performance.now() - room.anchor.monotonicMs
  const remaining = Date.parse(room.deadline) - room.anchor.serverMs - elapsed
  // Only requests close to the cutoff need the earlier edge timestamp.
  if (import.meta.env.VITE_LIVE_RECEIPT_RELAY !== 'true' || remaining > 1500)
    return rpc('answer_live_question', params)

  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  if (!data.session) throw new Error('AUTH_REQUIRED')
  const response = await fetch('/api/live-answer', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + data.session.access_token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.message)
  return result
}
