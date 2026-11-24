
import { useEffect, useState } from 'react'
import {
    Bell,
    BookOpen,
    CalendarDays,
    CheckCircle2,
    Clock,
    Radio,
    RefreshCw,
    FileEdit,
    Menu,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import teacherService from '../../services/teacherService'
import type { ExamResponse } from '../../types/exam'

function TeacherDashboard() {
    const { user, logout } = useAuth()

    const [exams, setExams] = useState<ExamResponse[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

    const fetchExams = async () => {
        try {
            setLoading(true)
            setError('')

            const response = await teacherService.getMyExams()
            setExams(response)
        } catch {
            setError(
                'Unable to load your examinations. Please check your connection and try again.',
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        void fetchExams()
    }, [])

    useEffect(() => {
        const handleLogout = () => logout()

        window.addEventListener('examsphere:teacher-logout', handleLogout)

        return () => {
            window.removeEventListener('examsphere:teacher-logout', handleLogout)
        }
    }, [logout])

    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileMenuOpen(false)
            }
        }

        window.addEventListener('keydown', handleEscape)

        return () => {
            window.removeEventListener('keydown', handleEscape)
        }
    }, [])

    const statistics = [
        {
            label: 'Total Examinations',
            value: exams.length,
            icon: BookOpen,
            color: 'bg-blue-50 text-blue-600',
        },
        {
            label: 'Draft Exams',
            value: exams.filter((exam) => exam.status === 'DRAFT').length,
            icon: FileEdit,
            color: 'bg-slate-100 text-slate-600',
        },
        {
            label: 'Scheduled Exams',
            value: exams.filter((exam) => exam.status === 'SCHEDULED').length,
            icon: CalendarDays,
            color: 'bg-purple-50 text-purple-600',
        },
        {
            label: 'Live Exams',
            value: exams.filter((exam) => exam.status === 'LIVE').length,
            icon: Radio,
            color: 'bg-emerald-50 text-emerald-600',
        },
        {
            label: 'Completed Exams',
            value: exams.filter((exam) => exam.status === 'COMPLETED').length,
            icon: CheckCircle2,
            color: 'bg-orange-50 text-orange-600',
        },
    ]

    const formatDate = (date: string | null) => {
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

    const statusStyles: Record<string, string> = {
        DRAFT: 'bg-slate-100 text-slate-700',
        SCHEDULED: 'bg-blue-50 text-blue-700',
        LIVE: 'bg-emerald-50 text-emerald-700',
        COMPLETED: 'bg-purple-50 text-purple-700',
        CANCELLED: 'bg-red-50 text-red-700',
    }

    return (
        <div className="flex min-h-screen bg-slate-50">
            <div className="hidden lg:block">
                <TeacherSidebar />
            </div>

            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Close navigation overlay"
                        onClick={() => setMobileMenuOpen(false)}
                        className="absolute inset-0 bg-slate-950/40"
                    />

                    <div className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-xl">
                        <TeacherSidebar
                            onClose={() => setMobileMenuOpen(false)}
                        />
                    </div>
                </div>
            )}

            <main className="min-w-0 flex-1">
                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => setMobileMenuOpen(true)}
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
                                Welcome to your teaching workspace
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
                            aria-label="Notifications"
                        >
                            <Bell size={20} />
                        </button>

                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700">
                                {user?.fullName.charAt(0).toUpperCase()}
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
                    </div>
                </header>

                <section className="p-4 sm:p-8">
                    <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">
                                Good to see you, {user?.fullName.split(' ')[0]}!
                            </h1>

                            <p className="mt-2 text-sm text-slate-500">
                                Here's an overview of your teaching activities.
                            </p>
                        </div>

                        <button
                            onClick={() => void fetchExams()}
                            disabled={loading}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw size={16} />
                            Refresh
                        </button>
                    </div>

                    {error && (
                        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                            <p className="text-sm text-red-700">{error}</p>

                            <button
                                onClick={() => void fetchExams()}
                                className="text-sm font-semibold text-red-700 hover:underline"
                            >
                                Try again
                            </button>
                        </div>
                    )}

                    <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {statistics.map((item) => {
                            const Icon = item.icon

                            return (
                                <article
                                    key={item.label}
                                    className="rounded-2xl border border-slate-200 bg-white p-5"
                                >
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-medium text-slate-500">
                                            {item.label}
                                        </p>

                                        <div className={`rounded-xl p-3 ${item.color}`}>
                                            <Icon size={21} />
                                        </div>
                                    </div>

                                    <p className="mt-4 text-3xl font-bold text-slate-900">
                                        {loading ? '—' : item.value}
                                    </p>
                                </article>
                            )
                        })}
                    </div>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        <div className="border-b border-slate-100 p-5">
                            <h2 className="font-bold text-slate-900">
                                Recent Examinations
                            </h2>

                            <p className="mt-1 text-xs text-slate-500">
                                Your recently created examinations
                            </p>
                        </div>

                        {loading ? (
                            <div className="p-10 text-center text-sm text-slate-500">
                                Loading your examinations...
                            </div>
                        ) : error && exams.length === 0 ? (
                            <div className="p-10 text-center text-sm text-slate-500">
                                Examination records could not be displayed.
                            </div>
                        ) : exams.length === 0 ? (
                            <div className="p-10 text-center">
                                <BookOpen className="mx-auto text-slate-300" size={36} />
                                <p className="mt-3 font-semibold text-slate-700">
                                    No examinations yet
                                </p>
                                <p className="mt-1 text-sm text-slate-500">
                                    Your examinations will appear here when you create them.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[650px] text-left">
                                    <thead className="bg-slate-50">
                                        <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            <th className="px-5 py-4">Examination</th>
                                            <th className="px-5 py-4">Duration</th>
                                            <th className="px-5 py-4">Start Date</th>
                                            <th className="px-5 py-4">Status</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {exams.slice(0, 5).map((exam) => (
                                            <tr key={exam.id} className="hover:bg-slate-50">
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
                                                    {formatDate(exam.startTime)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[exam.status] ??
                                                            'bg-slate-100 text-slate-700'
                                                            }`}
                                                    >
                                                        {exam.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </section>
            </main>
        </div>
    )
}

export default TeacherDashboard
