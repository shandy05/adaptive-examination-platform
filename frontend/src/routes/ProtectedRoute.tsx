
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthContext'
import type { UserRole } from '../types/auth'

interface ProtectedRouteProps {
    allowedRoles?: UserRole[]
}

function ProtectedRoute({ allowedRoles }: ProtectedRouteProps) {
    const { user, isAuthenticated } = useAuth()

    if (!isAuthenticated || !user) {
        return <Navigate to="/login" replace />
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        const dashboardRoutes: Record<UserRole, string> = {
            ADMIN: '/admin',
            TEACHER: '/teacher',
            STUDENT: '/student',
        }

        return <Navigate to={dashboardRoutes[user.role]} replace />
    }

    return <Outlet />
}

export default ProtectedRoute
