import { useQuery } from '@tanstack/react-query'
import { rpc } from '../../lib/rpc'

export function useStudentNotifications(profile, offset, limit) {
  return useQuery({
    queryKey: ['student-notifications', profile?.id, offset, limit],
    enabled: profile?.status === 'active',
    queryFn: () =>
      rpc('list_student_notifications', { p_offset: offset, p_limit: limit }),
    staleTime: 0,
    refetchInterval: 45_000,
    refetchOnWindowFocus: true,
    retry: false,
  })
}
