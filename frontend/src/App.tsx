
import { Navigate, Route, Routes } from 'react-router-dom'

import { useAuth } from './features/auth/AuthContext'

import AdminDashboard from './features/admin/AdminDashboard'
import ExamManagement from './features/admin/ExamManagement'
import UserManagement from './features/admin/UserManagement'

import TeacherDashboard from './features/teacher/TeacherDashboard'
import TeacherExaminations from './features/teacher/TeacherExaminations'
import TeacherQuestionBank from './features/teacher/TeacherQuestionBank'
import TeacherAssignments from './features/teacher/TeacherAssignments'
import TeacherMonitoring from './features/teacher/TeacherMonitoring'

import StudentDashboard from './features/student/StudentDashboard'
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
          <ProtectedRoute
            allowedRoles={['ADMIN']}
          />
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
          <ProtectedRoute
            allowedRoles={['TEACHER']}
          />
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
      </Route>

      {/* Student Routes */}
      <Route
        element={
          <ProtectedRoute
            allowedRoles={['STUDENT']}
          />
        }
      >
        <Route
          path="/student"
          element={<StudentDashboard />}
        />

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
