
import {
  Navigate,
  Route,
  Routes,
} from 'react-router-dom'

import { useAuth } from './features/auth/AuthContext'

import AdminDashboard from './features/admin/AdminDashboard'
import ExamManagement from './features/admin/ExamManagement'
import UserManagement from './features/admin/UserManagement'

import TeacherDashboard from './features/teacher/TeacherDashboard'
import TeacherExaminations from './features/teacher/TeacherExaminations'
import TeacherQuestionBank from './features/teacher/TeacherQuestionBank'
import TeacherAssignments from './features/teacher/TeacherAssignments'
import TeacherMonitoring from './features/teacher/TeacherMonitoring'
import TeacherResults from './features/teacher/TeacherResults'
import TeacherAnalytics from './features/teacher/TeacherAnalytics'

import StudentLayout from './features/student/StudentLayout'
import StudentHome from './features/student/StudentHome'
import StudentDashboard from './features/student/StudentDashboard'
import StudentHistory from './features/student/StudentHistory'
import StudentResults from './features/student/StudentResults'
import StudentResultDetail from './features/student/StudentResultDetail'
import StudentProfile from './features/student/StudentProfile'
import StudentExamPage from './features/student/StudentExamPage'

import LoginPage from './features/auth/LoginPage'
import RegisterPage from './features/auth/RegisterPage'

import ProtectedRoute from './routes/ProtectedRoute'

import type { UserRole } from './types/auth'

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
          element={<AdminDashboard />}
        />

        <Route
          path="/admin/users"
          element={<UserManagement />}
        />

        <Route
          path="/admin/exams"
          element={<ExamManagement />}
        />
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
  )
}

export default App
