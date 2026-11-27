
import { Suspense, lazy } from 'react'
import {
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'

import { useAuth } from './features/auth/AuthContext'
import ProtectedRoute from './routes/ProtectedRoute'

import type { UserRole } from './types/auth'

// Public pages
const LoginPage = lazy(
  () => import('./features/auth/LoginPage')
)

const RegisterPage = lazy(
  () => import('./features/auth/RegisterPage')
)

// Admin layout and pages
const AdminLayout = lazy(
  () => import('./features/admin/AdminLayout')
)

const AdminDashboard = lazy(
  () => import('./features/admin/AdminDashboard')
)

const ExamManagement = lazy(
  () => import('./features/admin/ExamManagement')
)

const UserManagement = lazy(
  () => import('./features/admin/UserManagement')
)

const AdminSettings = lazy(
  () => import('./features/admin/AdminSettings')
)

const AdminSecurity = lazy(
  () => import('./features/admin/AdminSecurity')
)

// Teacher pages
const TeacherDashboard = lazy(
  () => import('./features/teacher/TeacherDashboard')
)

const TeacherExaminations = lazy(
  () => import('./features/teacher/TeacherExaminations')
)

const CreateExamPage = lazy(
  () => import('./features/teacher/CreateExamPage')
)

const TeacherQuestionBank = lazy(
  () => import('./features/teacher/TeacherQuestionBank')
)

const TeacherAssignments = lazy(
  () => import('./features/teacher/TeacherAssignments')
)

const TeacherMonitoring = lazy(
  () => import('./features/teacher/TeacherMonitoring')
)

const TeacherResults = lazy(
  () => import('./features/teacher/TeacherResults')
)

const TeacherAnalytics = lazy(
  () => import('./features/teacher/TeacherAnalytics')
)

// Student pages
const StudentLayout = lazy(
  () => import('./features/student/StudentLayout')
)

const StudentHome = lazy(
  () => import('./features/student/StudentHome')
)

const StudentDashboard = lazy(
  () => import('./features/student/StudentDashboard')
)

const StudentHistory = lazy(
  () => import('./features/student/StudentHistory')
)

const StudentResults = lazy(
  () => import('./features/student/StudentResults')
)

const StudentResultDetail = lazy(
  () => import('./features/student/StudentResultDetail')
)

const StudentProfile = lazy(
  () => import('./features/student/StudentProfile')
)

const StudentExamPage = lazy(
  () => import('./features/student/StudentExamPage')
)

function PageLoadingFallback() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 px-4"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-4">
        <div
          className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-blue-600"
          aria-hidden="true"
        />

        <p className="text-sm font-medium text-slate-600">
          Loading ExamSphere...
        </p>
      </div>
    </main>
  )
}

function HomeRedirect() {
  const { user, isAuthenticated } = useAuth()

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  const dashboardRoutes: Record<UserRole, string> = {
    ADMIN: '/admin',
    TEACHER: '/teacher',
    STUDENT: '/student',
  }

  return (
    <Navigate
      to={dashboardRoutes[user.role]}
      replace
    />
  )
}

function App() {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <Routes>
        {/* Public Routes */}
        <Route
          path="/"
          element={<HomeRedirect />}
        />

        <Route
          path="/login"
          element={<LoginPage />}
        />

        <Route
          path="/register"
          element={<RegisterPage />}
        />

        {/* Admin Routes */}
        <Route
          element={
            <ProtectedRoute allowedRoles={['ADMIN']} />
          }
        >
          <Route
            path="/admin"
            element={<AdminLayout />}
          >
            <Route
              index
              element={<AdminDashboard />}
            />

            <Route
              path="users"
              element={<UserManagement />}
            />

            <Route
              path="exams"
              element={<ExamManagement />}
            />

            <Route
              path="settings"
              element={<AdminSettings />}
            />

            <Route
              path="security"
              element={<AdminSecurity />}
            />
          </Route>
        </Route>

        {/* Teacher Routes */}
        <Route
          element={
            <ProtectedRoute allowedRoles={['TEACHER']} />
          }
        >
          <Route
            path="/teacher"
            element={<TeacherDashboard />}
          />

          <Route
            path="/teacher/exams"
            element={<TeacherExaminations />}
          />

          {/* Create Examination */}
          <Route
            path="/teacher/exams/create"
            element={<CreateExamPage />}
          />

          <Route
            path="/teacher/questions"
            element={<TeacherQuestionBank />}
          />

          <Route
            path="/teacher/assignments"
            element={<TeacherAssignments />}
          />

          <Route
            path="/teacher/monitoring"
            element={<TeacherMonitoring />}
          />

          <Route
            path="/teacher/results"
            element={<TeacherResults />}
          />

          <Route
            path="/teacher/analytics"
            element={<TeacherAnalytics />}
          />
        </Route>

        {/* Student Routes */}
        <Route
          element={
            <ProtectedRoute allowedRoles={['STUDENT']} />
          }
        >
          <Route
            path="/student"
            element={<StudentLayout />}
          >
            <Route
              index
              element={<StudentHome />}
            />

            <Route
              path="exams"
              element={<StudentDashboard />}
            />

            <Route
              path="history"
              element={<StudentHistory />}
            />

            <Route
              path="results"
              element={<StudentResults />}
            />

            <Route
              path="results/:attemptId"
              element={<StudentResultDetail />}
            />

            <Route
              path="profile"
              element={<StudentProfile />}
            />
          </Route>

          <Route
            path="/student/attempts/:attemptId"
            element={<StudentExamPage />}
          />
        </Route>

        {/* Fallback Route */}
        <Route
          path="*"
          element={<HomeRedirect />}
        />
      </Routes>
    </Suspense>
  )
}

export default App

