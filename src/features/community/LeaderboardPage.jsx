import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router-dom'
import { Skeleton } from '../../components/feedback/States'
import { rpc } from '../../lib/rpc'
import { useAuth } from '../auth/authContext'
import { RankingBoard } from './RankingBoard'

export default function LeaderboardPage() {
  const { id } = useParams()
  const { session, loading } = useAuth()
  const user = session?.user.id || 'guest'
  // Reuse the preview when navigating from the quiz. Ranking has its own access check.
  const detail = useQuery({
    queryKey: ['quiz-detail', id, user],
    queryFn: () => rpc('get_quiz_detail', { p_quiz_id: id }),
    enabled: !loading,
  })
  if (loading) return <Skeleton />
  return <RankingBoard key={id + user} quizId={id} quiz={detail.data} />
}
