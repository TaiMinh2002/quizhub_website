import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { SubmissionFeedbackEditor } from '../../components/quiz/SubmissionFeedbackEditor'
import { QueryState } from '../community/QueryState'
import { useClassroomQuery } from './useClassroom'

export default function AssignmentSubmissionPage() {
  const { id, assignmentId, attemptId } = useParams()
  const gradebook = `/classes/${id}/assignments/${assignmentId}/results`
  const params = {
    p_class_id: id,
    p_assignment_id: assignmentId,
    p_attempt_id: attemptId,
  }
  const query = useClassroomQuery('get_assignment_submission', params)
  return (
    <section className="room-page gradebook assignment-submission">
      <Link className="reset-link" to={gradebook}>
        <ArrowLeft size={17} />
        Về bảng điểm
      </Link>
      <QueryState query={query}>
        {(data) => (
          <SubmissionFeedbackEditor
            key={attemptId}
            saveRpc="save_assignment_feedback"
            data={data}
            params={params}
            refresh={query.refetch}
          />
        )}
      </QueryState>
    </section>
  )
}
