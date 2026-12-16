import { AppErrorBoundary } from '../components/feedback/AppErrorBoundary'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { Providers } from './providers'
import { PublicLayout } from '../components/layout/PublicLayout'
import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { EmptyState, Skeleton } from '../components/feedback/States'
import { RequireAuth } from '../features/auth/RequireAuth'
import HomePage from '../features/catalog/HomePage'
const ExplorePage = lazy(() => import('../features/catalog/ExplorePage'))
const DemoPage = lazy(() => import('../features/catalog/DemoPage'))
const LoginPage = lazy(() => import('../features/auth/LoginPage'))
const ForgotPasswordPage = lazy(
  () => import('../features/auth/ForgotPasswordPage'),
)
const RegisterPage = lazy(() => import('../features/auth/RegisterPage'))
const CallbackPage = lazy(() => import('../features/auth/CallbackPage'))
const ProfilePage = lazy(() => import('../features/profile/ProfilePage'))
const DashboardPage = lazy(() => import('../features/profile/DashboardPage'))
const AdminPage = lazy(() => import('../features/admin/AdminPage'))
const AdminUsersPage = lazy(() => import('../features/admin/AdminUsersPage'))
const AdminTaxonomyPage = lazy(
  () => import('../features/admin/AdminTaxonomyPage'),
)
const AuditPage = lazy(() => import('../features/admin/AuditPage'))
const CreatorPage = lazy(() => import('../features/creator/CreatorPage'))
const BanksPage = lazy(() => import('../features/creator/BanksPage'))
const BankPage = lazy(() => import('../features/creator/BankPage'))
const QuizzesPage = lazy(() => import('../features/creator/QuizzesPage'))
const NewQuizPage = lazy(() => import('../features/creator/NewQuizPage'))
const QuizEditorPage = lazy(() => import('../features/creator/QuizEditorPage'))
const QuizDetailPage = lazy(() => import('../features/catalog/QuizDetailPage'))
const JoinPage = lazy(() => import('../features/catalog/JoinPage'))
const AttemptPage = lazy(() => import('../features/exam/AttemptPage'))
const SpeakingPage = lazy(() => import('../features/exam/SpeakingPage'))
const ResultPage = lazy(() => import('../features/exam/ResultPage'))
const HistoryPage = lazy(() => import('../features/exam/HistoryPage'))
const ImportPage = lazy(() => import('../features/tools/ImportPage'))
const AuthorMediaPage = lazy(() => import('../features/media/AuthorMediaPage'))
const LearningLibraryPage = lazy(
  () => import('../features/library/LearningLibraryPage'),
)
const LiveLobbyPage = lazy(() => import('../features/live/LiveLobbyPage'))
const LiveRoomPage = lazy(() => import('../features/live/LiveRoomPage'))
const FlashcardsPage = lazy(
  () => import('../features/flashcards/FlashcardsPage'),
)
const DrillPage = lazy(() => import('../features/tools/DrillPage'))
const CodeSubmissionsPage = lazy(
  () => import('../features/creator/CodeSubmissionsPage'),
)
const CreatorAnalyticsPage = lazy(
  () => import('../features/analytics/CreatorAnalyticsPage'),
)
const PersonalListsPage = lazy(
  () => import('../features/community/PersonalListsPage'),
)
const LeaderboardPage = lazy(
  () => import('../features/community/LeaderboardPage'),
)
const NotificationsPage = lazy(
  () => import('../features/notifications/NotificationsPage'),
)
const ClassesPage = lazy(() => import('../features/classroom/ClassesPage'))
const ClassPage = lazy(() => import('../features/classroom/ClassPage'))
const AssignmentPage = lazy(
  () => import('../features/classroom/AssignmentPage'),
)
const AssignmentSubmissionPage = lazy(
  () => import('../features/classroom/AssignmentSubmissionPage'),
)
const AssignmentResultsPage = lazy(
  () => import('../features/classroom/AssignmentResultsPage'),
)
const ModerationPage = lazy(
  () => import('../features/moderation/ModerationPage'),
)
const ReportsPage = lazy(() => import('../features/moderation/ReportsPage'))
const ContentPage = lazy(() => import('../features/moderation/ContentPage'))
const ModerationAuditPage = lazy(
  () => import('../features/moderation/ModerationAuditPage'),
)
const UsagePage = lazy(() => import('../features/admin/UsagePage'))
export default function App() {
  return (
    <AppErrorBoundary>
      <Providers>
        <BrowserRouter>
          <Suspense fallback={<Skeleton />}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route index element={<HomePage />} />
                <Route path="explore" element={<ExplorePage />} />
                <Route path="demo" element={<DemoPage />} />
                <Route path="categories/:slug" element={<ExplorePage />} />
                <Route path="subjects/:slug" element={<ExplorePage />} />
                <Route
                  path="quiz/:id/leaderboard"
                  element={<LeaderboardPage />}
                />
                <Route path="quiz/:id" element={<QuizDetailPage />} />
                <Route path="join" element={<JoinPage />} />
                <Route path="join/quiz/:code" element={<JoinPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route
                  path="forgot-password"
                  element={<ForgotPasswordPage />}
                />
                <Route path="register" element={<RegisterPage />} />
                <Route path="auth/callback" element={<CallbackPage />} />
                <Route element={<RequireAuth />}>
                  <Route path="quiz/:id/speaking" element={<SpeakingPage />} />
                  <Route path="attempt/:id" element={<AttemptPage />} />
                  <Route path="attempt/:id/result" element={<ResultPage />} />
                  <Route element={<WorkspaceLayout />}>
                    <Route path="creator" element={<CreatorPage />} />
                    <Route path="creator/banks" element={<BanksPage />} />
                    <Route path="creator/media" element={<AuthorMediaPage />} />
                    <Route path="creator/banks/:id" element={<BankPage />} />
                    <Route path="creator/quizzes" element={<QuizzesPage />} />
                    <Route
                      path="creator/quizzes/new"
                      element={<NewQuizPage />}
                    />
                    <Route
                      path="creator/quizzes/:id/edit"
                      element={<QuizEditorPage />}
                    />
                    <Route
                      path="creator/banks/:id/import"
                      element={<ImportPage />}
                    />
                    <Route
                      path="creator/quizzes/:id/results"
                      element={<CreatorAnalyticsPage />}
                    />
                    <Route
                      path="creator/quizzes/:id/submissions"
                      element={<CodeSubmissionsPage />}
                    />
                    <Route
                      path="creator/quizzes/:id/submissions/:attemptId"
                      element={<CodeSubmissionsPage />}
                    />
                    <Route path="review" element={<DrillPage />} />
                    <Route path="flashcards" element={<FlashcardsPage />} />
                    <Route path="live" element={<LiveLobbyPage />} />
                    <Route path="library" element={<LearningLibraryPage />} />
                    <Route path="live/:roomId" element={<LiveRoomPage />} />
                    <Route path="favorites" element={<PersonalListsPage />} />
                    <Route
                      path="reports"
                      element={<PersonalListsPage key="reports" reports />}
                    />
                    <Route
                      path="notifications"
                      element={<NotificationsPage />}
                    />
                    <Route path="classes" element={<ClassesPage />} />
                    <Route path="classes/:id" element={<ClassPage />} />
                    <Route
                      path="classes/:id/assignments/:assignmentId"
                      element={<AssignmentPage />}
                    />
                    <Route
                      path="classes/:id/assignments/:assignmentId/results"
                      element={<AssignmentResultsPage />}
                    />
                    <Route
                      path="classes/:id/assignments/:assignmentId/results/submission/:attemptId"
                      element={<AssignmentSubmissionPage />}
                    />
                    <Route path="history" element={<HistoryPage />} />
                    <Route path="dashboard" element={<DashboardPage />} />
                    <Route path="profile" element={<ProfilePage />} />
                  </Route>
                </Route>
                <Route element={<RequireAuth roles={['admin', 'moderator']} />}>
                  <Route element={<WorkspaceLayout moderation />}>
                    <Route path="moderation" element={<ModerationPage />} />
                    <Route
                      path="moderation/reports"
                      element={<ReportsPage />}
                    />
                    <Route
                      path="moderation/content"
                      element={<ContentPage />}
                    />
                    <Route
                      path="moderation/audit"
                      element={<ModerationAuditPage />}
                    />
                  </Route>
                </Route>
                <Route element={<RequireAuth roles={['admin']} />}>
                  <Route element={<WorkspaceLayout admin />}>
                    <Route path="admin" element={<AdminPage />} />
                    <Route path="admin/users" element={<AdminUsersPage />} />
                    <Route
                      path="admin/categories"
                      element={<AdminTaxonomyPage />}
                    />
                    <Route path="admin/usage" element={<UsagePage />} />
                    <Route path="admin/audit" element={<AuditPage />} />
                  </Route>
                </Route>
                <Route
                  path="403"
                  element={
                    <EmptyState title="Bạn không có quyền truy cập">
                      <Link to="/">Về trang chủ</Link>
                    </EmptyState>
                  }
                />
                <Route
                  path="*"
                  element={
                    <EmptyState title="Không tìm thấy trang">
                      <Link to="/">Về trang chủ</Link>
                    </EmptyState>
                  }
                />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </Providers>
    </AppErrorBoundary>
  )
}
