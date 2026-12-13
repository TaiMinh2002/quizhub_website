import { supabase } from './supabase'
export async function rpc(name, params) {
  if (!supabase) throw new Error('CONFIG_REQUIRED')
  const { data, error } = await supabase.rpc(name, params)
  if (error) throw error
  return data
}
