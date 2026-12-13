import { createClient } from '@supabase/supabase-js'
import { env } from './env'
export const supabase = env.configured
  ? createClient(env.url, env.key, {
      auth: { flowType: 'pkce', detectSessionInUrl: false },
    })
  : null
