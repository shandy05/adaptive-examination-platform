
import { useState } from 'react'
import {
    Activity,
    BookOpen,
    GraduationCap,
    LayoutDashboard,
    LogOut,
    Menu,
    Trophy,
    UserRound,
    X,
} from 'lucide-react'
import {
    NavLink,
    Outlet,
    useNavigate,
} from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'

const navigationItems = [
    {
        label: 'Dashboard',
        path: '/student',
        icon: LayoutDashboard,
        end: true,
    },
    {
        label: 'My Examinations',
        path: '/student/exams',
        icon: BookOpen,
        end: false,
    },
    {
        label: 'Attempt History',
        path: '/student/history',
        icon: Activity,
        end: false,
    },
    {
        label: 'My Results',
        path: '/student/results',
        icon: Trophy,
        end: false,
    },
    {
        label: 'My Profile',
        path: '/student/profile',
        icon: UserRound,
        end: false,
    },
]

function StudentLayout() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()

    const [mobileMenuOpen, setMobileMenuOpen] =
        useState(false)

    const closeMobileMenu = () => {
        setMobileMenuOpen(false)
    }

    const handleLogout = () => {
        closeMobileMenu()
        logout()
        navigate('/login', { replace: true })
    }

    const sidebarContent = (
        <>
            <div className="border-b border-slate-200 px-6 py-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
                        <GraduationCap size={24} />
                    </div>

                    <div>
                        <h1 className="text-lg font-bold text-slate-900">
                            ExamSphere
                        </h1>
                        <p className="text-xs font-medium text-slate-500">
                            Student Portal
                        </p>
                    </div>
                </div>
            </div>

            <nav
                aria-label="Student navigation"
                className="flex-1 space-y-2 px-4 py-6"
            >
                <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Navigation
                </p>

                {navigationItems.map((item) => {
                    const Icon = item.icon

                    return (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.end}
                            onClick={closeMobileMenu}
                            className={({ isActive }) =>
                                `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold transition ${isActive
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`
                            }
                        >
                            <Icon size={19} />
                            {item.label}
                        </NavLink>
                    )
                })}
            </nav>

            <div className="border-t border-slate-200 p-4">
                <div className="mb-3 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                        {user?.fullName?.charAt(0).toUpperCase() || 'S'}
                    </div>

                    <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">
                            {user?.fullName || 'Student'}
                        </p>

                        <p className="truncate text-xs text-slate-500">
                            {user?.email || 'Student account'}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-semibold text-red-600 hover:bg-red-50"
                >
                    <LogOut size={19} />
                    Logout
                </button>
            </div>
        </>
    )

    return (
        <div className="flex min-h-screen bg-slate-50">
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-slate-200 bg-white lg:flex">
                {sidebarContent}
            </aside>

            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Close navigation"
                        onClick={closeMobileMenu}
                        className="absolute inset-0 bg-slate-950/50"
                    />

                    <aside className="relative flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto bg-white shadow-xl">
                        <button
                            type="button"
                            aria-label="Close menu"
                            onClick={closeMobileMenu}
                            className="absolute right-3 top-4 rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                        >
                            <X size={20} />
                        </button>

                        {sidebarContent}
                    </aside>
                </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 lg:hidden">
                    <div className="flex items-center gap-2">
                        <GraduationCap
                            size={23}
                            className="text-blue-600"
                        />
                        <span className="font-bold text-slate-900">
                            ExamSphere
                        </span>
                    </div>

                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(true)}
                        aria-label="Open student navigation"
                        aria-expanded={mobileMenuOpen}
                        className="rounded-lg p-2 text-slate-700 hover:bg-slate-100"
                    >
                        <Menu size={23} />
                    </button>
                </header>

                <div className="min-w-0 flex-1">
                    <Outlet />
                </div>
            </div>
        </div>
    )
}

export default StudentLayout
