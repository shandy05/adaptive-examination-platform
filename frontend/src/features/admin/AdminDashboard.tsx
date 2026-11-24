
import { useEffect, useState } from 'react'
import {
    Activity,
    BookOpen,
    GraduationCap,
    LayoutDashboard,
    LogOut,
    Settings,
    ShieldCheck,
    Users,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import adminService from '../../services/adminService'
import type { AdminDashboardStats } from '../../types/admin'

function AdminDashboard() {
    const { user, logout } = useAuth()

    const [stats, setStats] = useState<AdminDashboardStats | null>(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let isMounted = true

        const fetchDashboardStats = async () => {
            try {
                setLoading(true)
                setError(null)

                const data = await adminService.getDashboardStats()

                if (isMounted) {
                    setStats(data)
                }
            } catch {
                if (isMounted) {
                    setError('Unable to load dashboard statistics. Please try again.')
                }
            } finally {
                if (isMounted) {
                    setLoading(false)
                }
            }
        }

        fetchDashboardStats()

        return () => {
            isMounted = false
        }
    }, [])

    const statCards = [
        {
            title: 'Total Users',
            value: stats?.totalUsers,
            description: 'Registered platform users',
            icon: Users,
        },
        {
            title: 'Total Exams',
            value: stats?.totalExams,
            description: 'Created examinations',
            icon: BookOpen,
        },
        {
            title: 'Students',
            value: stats?.totalStudents,
            description: 'Student accounts',
            icon: GraduationCap,
        },
        {
            title: 'Active Exams',
            value: stats?.activeExams,
            description: 'Currently running exams',
            icon: Activity,
        },
    ]

    const navigationItems = [
        { label: 'Dashboard', path: '/admin', icon: LayoutDashboard, end: true },
        { label: 'User Management', path: '/admin/users', icon: Users },
        { label: 'Examinations', path: '/admin/exams', icon: BookOpen },
        { label: 'Security', path: '/admin/security', icon: ShieldCheck },
        { label: 'Settings', path: '/admin/settings', icon: Settings },
    ]

    return (
        <div className="flex min-h-screen bg-slate-50">
            <aside className="hidden w-64 flex-col border-r border-slate-200 bg-white md:flex">
                <div className="flex h-20 items-center gap-3 border-b border-slate-100 px-6">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                        <GraduationCap size={23} />
                    </div>
                    <span className="text-xl font-bold text-slate-900">
                        ExamSphere
                    </span>
                </div>

                <div className="px-4 py-6">
                    <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Administration
                    </p>

                    <nav className="space-y-1">
                        {navigationItems.map((item) => {
                            const Icon = item.icon

                            return (
                                <NavLink
                                    key={item.label}
                                    to={item.path}
                                    end={item.end}
                                    className={({ isActive }) =>
                                        `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${isActive
                                            ? 'bg-blue-50 font-semibold text-blue-700'
                                            : 'text-slate-600 hover:bg-slate-50'
                                        }`
                                    }
                                >
                                    <Icon size={19} />
                                    {item.label}
                                </NavLink>
                            )
                        })}
                    </nav>
                </div>

                <div className="mt-auto border-t border-slate-100 p-4">
                    <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">
                            {user?.fullName.charAt(0).toUpperCase() ?? 'A'}
                        </div>

                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-800">
                                {user?.fullName}
                            </p>
                            <p className="text-xs text-slate-500">Administrator</p>
                        </div>
                    </div>

                    <button
                        onClick={logout}
                        className="mt-3 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600"
                    >
                        <LogOut size={19} />
                        Sign out
                    </button>
                </div>
            </aside>

            <main className="min-w-0 flex-1">
                <header className="flex min-h-20 items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8">
                    <div>
                        <p className="text-sm text-slate-500">Administration</p>
                        <h1 className="text-xl font-bold text-slate-900">
                            Dashboard
                        </h1>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="hidden text-sm text-slate-600 sm:block">
                            {user?.fullName}
                        </span>
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                            {user?.fullName.charAt(0).toUpperCase() ?? 'A'}
                        </div>
                    </div>
                </header>

                <div className="p-5 sm:p-8">
                    <section className="mb-8">
                        <h2 className="text-2xl font-bold text-slate-900">
                            Welcome back, {user?.fullName}
                        </h2>
                        <p className="mt-2 text-sm text-slate-500">
                            Here's an overview of your examination platform.
                        </p>
                    </section>

                    {error && (
                        <div
                            role="alert"
                            className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                        >
                            {error}
                        </div>
                    )}

                    <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                        {statCards.map((stat) => {
                            const Icon = stat.icon

                            return (
                                <article
                                    key={stat.title}
                                    className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                                >
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-medium text-slate-500">
                                            {stat.title}
                                        </p>
                                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                            <Icon size={21} />
                                        </div>
                                    </div>

                                    <p className="mt-5 text-3xl font-bold text-slate-900">
                                        {loading ? '...' : stat.value ?? '—'}
                                    </p>

                                    <p className="mt-2 text-xs text-slate-500">
                                        {stat.description}
                                    </p>
                                </article>
                            )
                        })}
                    </section>

                    <section className="mt-8 grid gap-5 xl:grid-cols-3">
                        <article className="rounded-2xl border border-slate-200 bg-white p-6 xl:col-span-2">
                            <h3 className="text-lg font-bold text-slate-900">
                                Platform Overview
                            </h3>
                            <p className="mt-2 text-sm text-slate-500">
                                Your administrative workspace is ready.
                            </p>

                            <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center">
                                <Activity size={32} className="mx-auto text-slate-400" />
                                <p className="mt-3 font-semibold text-slate-700">
                                    Analytics will appear here
                                </p>
                                <p className="mt-1 text-sm text-slate-500">
                                    Detailed platform activity and performance analytics will be connected in a later step.
                                </p>
                            </div>
                        </article>

                        <article className="rounded-2xl border border-slate-200 bg-white p-6">
                            <h3 className="text-lg font-bold text-slate-900">
                                Quick Information
                            </h3>

                            <div className="mt-5 space-y-4">
                                <div>
                                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                        Account
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-slate-800">
                                        {user?.fullName}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                        Email
                                    </p>
                                    <p className="mt-1 break-all text-sm font-semibold text-slate-800">
                                        {user?.email}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                        Role
                                    </p>
                                    <p className="mt-1 text-sm font-semibold text-blue-700">
                                        Administrator
                                    </p>
                                </div>
                            </div>
                        </article>
                    </section>
                </div>
            </main>
        </div>
    )
}

export default AdminDashboard
