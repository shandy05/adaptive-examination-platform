
import { useEffect, useState } from 'react'

import {
    Activity,
    ArrowRight,
    BarChart3,
    BookOpen,
    CalendarDays,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    FileEdit,
    Menu,
    Plus,
    Radio,
    RefreshCw,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import teacherService from '../../services/teacherService'
import type { ExamResponse } from '../../types/exam'

const statusStyles: Record<string, string> = {
    DRAFT: 'bg-slate-100 text-slate-700',
    SCHEDULED: 'bg-blue-50 text-blue-700',
    LIVE: 'bg-emerald-50 text-emerald-700',
    COMPLETED: 'bg-purple-50 text-purple-700',
    CANCELLED: 'bg-red-50 text-red-700',
}

const quickLinks = [
    {
        title: 'My Examinations',
        description:
            'Create examinations, manage schedules, and configure assessments.',
        path: '/teacher/exams',
        icon: BookOpen,
        color: 'bg-blue-50 text-blue-600',
    },
    {
        title: 'Student Results',
        description:
            'Review examination scores and individual student performance.',
        path: '/teacher/results',
        icon: ClipboardCheck,
        color: 'bg-emerald-50 text-emerald-600',
    },
    {
        title: 'Exam Analytics',
        description:
            'Explore participation, question accuracy, and difficulty performance.',
        path: '/teacher/analytics',
        icon: BarChart3,
        color: 'bg-violet-50 text-violet-600',
    },
    {
        title: 'Live Monitoring',
        description:
            'Monitor examination submissions and student progress in real time.',
        path: '/teacher/monitoring',
        icon: Activity,
        color: 'bg-orange-50 text-orange-600',
    },
]

function formatDate(date: string | null): string {
    if (!date) {
        return 'Not scheduled'
    }

    const parsedDate = new Date(date)

    if (Number.isNaN(parsedDate.getTime())) {
        return '—'
    }

    return parsedDate.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

function TeacherDashboard() {
    const { user, logout } = useAuth()

    const [exams, setExams] = useState<ExamResponse[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const [mobileMenuOpen, setMobileMenuOpen] =
        useState(false)

    const [refreshKey, setRefreshKey] = useState(0)

    /*
     * Load the teacher's examinations.
     * State is updated in asynchronous callbacks,
     * not synchronously inside the effect body.
     */
    useEffect(() => {
        let active = true

        void teacherService
            .getMyExams()
            .then((response) => {
                if (!active) {
                    return
                }

                setExams(response)
                setError('')
            })
            .catch(() => {
                if (!active) {
                    return
                }

                setError(
                    'Unable to load your examinations. Please check your connection and try again.',
                )
            })
            .finally(() => {
                if (active) {
                    setLoading(false)
                }
            })

        return () => {
            active = false
        }
    }, [refreshKey])

    /*
     * Preserve the existing teacher logout event.
     */
    useEffect(() => {
        const handleLogout = () => logout()

        window.addEventListener(
            'examsphere:teacher-logout',
            handleLogout,
        )

        return () => {
            window.removeEventListener(
                'examsphere:teacher-logout',
                handleLogout,
            )
        }
    }, [logout])

    /*
     * Close mobile navigation when Escape is pressed.
     */
    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileMenuOpen(false)
            }
        }

        window.addEventListener(
            'keydown',
            handleEscape,
        )

        return () => {
            window.removeEventListener(
                'keydown',
                handleEscape,
            )
        }
    }, [])

    /*
     * Refresh examination statistics and records.
     */
    const handleRefresh = () => {
        setLoading(true)
        setError('')

        setRefreshKey((previous) => previous + 1)
    }

    /*
     * Calculate statistics from the backend response.
     */
    const statistics = [
        {
            label: 'Total Examinations',
            value: exams.length,
            icon: BookOpen,
            color: 'bg-blue-50 text-blue-600',
        },
        {
            label: 'Draft Exams',
            value: exams.filter(
                (exam) => exam.status === 'DRAFT',
            ).length,
            icon: FileEdit,
            color: 'bg-slate-100 text-slate-600',
        },
        {
            label: 'Scheduled Exams',
            value: exams.filter(
                (exam) => exam.status === 'SCHEDULED',
            ).length,
            icon: CalendarDays,
            color: 'bg-purple-50 text-purple-600',
        },
        {
            label: 'Live Exams',
            value: exams.filter(
                (exam) => exam.status === 'LIVE',
            ).length,
            icon: Radio,
            color: 'bg-emerald-50 text-emerald-600',
        },
        {
            label: 'Completed Exams',
            value: exams.filter(
                (exam) => exam.status === 'COMPLETED',
            ).length,
            icon: CheckCircle2,
            color: 'bg-orange-50 text-orange-600',
        },
    ]

    const firstName =
        user?.fullName?.trim().split(/\s+/)[0] || 'Teacher'

    return (
        <div className="flex min-h-screen bg-slate-50">
            {/* Desktop Sidebar */}
            <div className="hidden lg:block">
                <TeacherSidebar />
            </div>

            {/* Mobile Sidebar */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Close navigation overlay"
                        onClick={() =>
                            setMobileMenuOpen(false)
                        }
                        className="absolute inset-0 bg-slate-950/40"
                    />

                    <div className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-xl">
                        <TeacherSidebar
                            onClose={() =>
                                setMobileMenuOpen(false)
                            }
                        />
                    </div>
                </div>
            )}

            <main className="min-w-0 flex-1">
                {/* Header */}
                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() =>
                                setMobileMenuOpen(true)
                            }
                            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
                            aria-label="Open navigation"
                            aria-expanded={mobileMenuOpen}
                        >
                            <Menu size={22} />
                        </button>

                        <div>
                            <h2 className="text-lg font-bold text-slate-900">
                                Dashboard
                            </h2>

                            <p className="text-xs text-slate-500">
                                Your teaching workspace
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                            {user?.fullName?.charAt(0).toUpperCase() || 'T'}
                        </div>

                        <div className="hidden sm:block">
                            <p className="text-sm font-semibold text-slate-800">
                                {user?.fullName}
                            </p>

                            <p className="text-xs text-slate-500">
                                Teacher
                            </p>
                        </div>
                    </div>
                </header>

                <div className="mx-auto max-w-7xl p-4 sm:p-8">
                    {/* Welcome Section */}
                    <section className="mb-8 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">
                                Welcome back, {firstName}!
                            </h1>

                            <p className="mt-2 text-sm text-slate-500">
                                Manage examinations and access your
                                teaching tools from one place.
                            </p>
                        </div>

                        {/* Create Examination and Refresh */}
                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                to="/teacher/exams/create"
                                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                            >
                                <Plus size={17} />
                                Create Examination
                            </Link>

                            <button
                                type="button"
                                onClick={handleRefresh}
                                disabled={loading}
                                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                <RefreshCw
                                    size={16}
                                    className={
                                        loading
                                            ? 'animate-spin'
                                            : ''
                                    }
                                />
                                Refresh
                            </button>
                        </div>
                    </section>

                    {/* Error Message */}
                    {error && (
                        <div
                            role="alert"
                            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
                        >
                            <p className="text-sm text-red-700">
                                {error}
                            </p>

                            <button
                                type="button"
                                onClick={handleRefresh}
                                className="text-sm font-semibold text-red-700 hover:underline"
                            >
                                Try Again
                            </button>
                        </div>
                    )}

                    {/* Examination Statistics */}
                    <section className="mb-9">
                        <div className="mb-5">
                            <h2 className="text-xl font-bold text-slate-900">
                                Examination Overview
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Current status of your examinations.
                            </p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {statistics.map((item) => {
                                const Icon = item.icon

                                return (
                                    <article
                                        key={item.label}
                                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                                    >
                                        <div className="flex items-center justify-between">
                                            <p className="text-sm font-medium text-slate-500">
                                                {item.label}
                                            </p>

                                            <div
                                                className={`rounded-xl p-3 ${item.color}`}
                                            >
                                                <Icon size={21} />
                                            </div>
                                        </div>

                                        <p className="mt-4 text-3xl font-bold text-slate-900">
                                            {loading
                                                ? '—'
                                                : item.value}
                                        </p>
                                    </article>
                                )
                            })}
                        </div>
                    </section>

                    {/* Quick Access */}
                    <section className="mb-9">
                        <div className="mb-5">
                            <h2 className="text-xl font-bold text-slate-900">
                                Quick Access
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Open the dedicated page for each function.
                            </p>
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            {quickLinks.map((item) => {
                                const Icon = item.icon

                                return (
                                    <Link
                                        key={item.path}
                                        to={item.path}
                                        className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:shadow-md"
                                    >
                                        <div
                                            className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.color}`}
                                        >
                                            <Icon size={24} />
                                        </div>

                                        <h3 className="mt-5 text-lg font-bold text-slate-900">
                                            {item.title}
                                        </h3>

                                        <p className="mt-2 text-sm leading-6 text-slate-500">
                                            {item.description}
                                        </p>

                                        <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-blue-600">
                                            Open Page

                                            <ArrowRight
                                                size={17}
                                                className="transition-transform group-hover:translate-x-1"
                                            />
                                        </div>
                                    </Link>
                                )
                            })}
                        </div>
                    </section>

                    {/* Recent Examinations */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">
                            <div>
                                <h2 className="font-bold text-slate-900">
                                    Recent Examinations
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    Your recently created examinations
                                </p>
                            </div>

                            <Link
                                to="/teacher/exams"
                                className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600 hover:text-blue-700"
                            >
                                View All
                                <ArrowRight size={16} />
                            </Link>
                        </div>

                        {loading ? (
                            <div
                                role="status"
                                className="p-10 text-center text-sm text-slate-500"
                            >
                                Loading your examinations...
                            </div>
                        ) : error && exams.length === 0 ? (
                            <div className="p-10 text-center text-sm text-slate-500">
                                Examination records could not be displayed.
                            </div>
                        ) : exams.length === 0 ? (
                            <div className="p-10 text-center">
                                <BookOpen
                                    className="mx-auto text-slate-300"
                                    size={36}
                                />

                                <p className="mt-3 font-semibold text-slate-700">
                                    No examinations yet
                                </p>

                                <p className="mt-1 text-sm text-slate-500">
                                    Create your first examination to get started.
                                </p>

                                <Link
                                    to="/teacher/exams/create"
                                    className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-blue-600"
                                >
                                    <Plus size={17} />
                                    Create Examination
                                </Link>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[650px] text-left">
                                    <thead className="bg-slate-50">
                                        <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            <th className="px-5 py-4">
                                                Examination
                                            </th>

                                            <th className="px-5 py-4">
                                                Duration
                                            </th>

                                            <th className="px-5 py-4">
                                                Start Date
                                            </th>

                                            <th className="px-5 py-4">
                                                Status
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {exams.slice(0, 5).map(
                                            (exam) => (
                                                <tr
                                                    key={exam.id}
                                                    className="hover:bg-slate-50"
                                                >
                                                    <td className="px-5 py-4">
                                                        <p className="text-sm font-semibold text-slate-800">
                                                            {exam.title}
                                                        </p>

                                                        <p className="mt-1 text-xs text-slate-500">
                                                            {exam.subject}
                                                        </p>
                                                    </td>

                                                    <td className="px-5 py-4 text-sm text-slate-600">
                                                        <span className="flex items-center gap-2">
                                                            <Clock size={15} />
                                                            {exam.durationMinutes} min
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4 text-sm text-slate-600">
                                                        {formatDate(
                                                            exam.startTime,
                                                        )}
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <span
                                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[
                                                                exam.status
                                                                ] ??
                                                                'bg-slate-100 text-slate-700'
                                                                }`}
                                                        >
                                                            {exam.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ),
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            </main>
        </div>
    )
}

export default TeacherDashboard
