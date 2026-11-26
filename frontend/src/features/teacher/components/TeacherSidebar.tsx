
import {
    LayoutDashboard,
    BookOpen,
    Library,
    Users,
    Radio,
    ClipboardCheck,
    ChartNoAxesCombined,
    Settings,
    GraduationCap,
    LogOut,
    X,
} from 'lucide-react'

import { NavLink } from 'react-router-dom'

interface TeacherSidebarProps {
    onClose?: () => void
}

const navigationItems = [
    {
        label: 'Dashboard',
        path: '/teacher',
        icon: LayoutDashboard,
    },
    {
        label: 'My Examinations',
        path: '/teacher/exams',
        icon: BookOpen,
    },
    {
        label: 'Question Bank',
        path: '/teacher/questions',
        icon: Library,
    },
    {
        label: 'Student Assignments',
        path: '/teacher/assignments',
        icon: Users,
    },
    {
        label: 'Live Monitoring',
        path: '/teacher/monitoring',
        icon: Radio,
    },
    {
        label: 'Student Results',
        path: '/teacher/results',
        icon: ClipboardCheck,
    },
    {
        label: 'Exam Analytics',
        path: '/teacher/analytics',
        icon: ChartNoAxesCombined,
    },
]

function TeacherSidebar({
    onClose,
}: TeacherSidebarProps) {
    return (
        <aside className="flex h-full w-72 flex-col border-r border-slate-200 bg-white">
            {/* Branding */}
            <div className="flex h-20 items-center justify-between border-b border-slate-100 px-6">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                        <GraduationCap size={23} />
                    </div>

                    <div>
                        <h1 className="text-lg font-bold text-slate-900">
                            ExamSphere
                        </h1>

                        <p className="text-xs text-slate-500">
                            Teacher Portal
                        </p>
                    </div>
                </div>

                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
                        aria-label="Close navigation"
                    >
                        <X size={20} />
                    </button>
                )}
            </div>

            {/* Main Navigation */}
            <nav
                aria-label="Teacher navigation"
                className="flex-1 space-y-2 overflow-y-auto px-4 py-6"
            >
                <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Workspace
                </p>

                {navigationItems.map((item) => {
                    const Icon = item.icon

                    return (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.path === '/teacher'}
                            onClick={onClose}
                            className={({ isActive }) =>
                                `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition ${isActive
                                    ? 'bg-blue-50 font-semibold text-blue-700'
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                }`
                            }
                        >
                            <Icon size={19} />
                            {item.label}
                        </NavLink>
                    )
                })}
            </nav>

            {/* Account Actions */}
            <div className="border-t border-slate-100 p-4">
                <NavLink
                    to="/teacher/settings"
                    onClick={onClose}
                    className={({ isActive }) =>
                        `mb-2 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium ${isActive
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-slate-600 hover:bg-slate-50'
                        }`
                    }
                >
                    <Settings size={19} />
                    Settings
                </NavLink>

                <button
                    type="button"
                    onClick={() => {
                        onClose?.()

                        window.dispatchEvent(
                            new Event('examsphere:teacher-logout'),
                        )
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                    <LogOut size={19} />
                    Sign out
                </button>
            </div>
        </aside>
    )
}

export default TeacherSidebar
