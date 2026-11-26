
import { useEffect, useMemo, useState } from 'react'
import {
    ArrowLeft,
    BookOpen,
    Clock,
    Search,
    Filter,
    CalendarDays,
    RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import adminService from '../../services/adminService'
import type { ExamResponse, ExamStatus } from '../../types/exam'

function ExamManagement() {
    const [exams, setExams] = useState<ExamResponse[]>([])
    const [search, setSearch] = useState('')
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [subjectFilter, setSubjectFilter] = useState('ALL')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)

    // Fetch data asynchronously. State updates run in Promise callbacks,
    // avoiding synchronous setState calls inside useEffect.
    useEffect(() => {
        let active = true

        void adminService
            .getExams()
            .then((response) => {
                if (!active) return

                setExams(response)
                setError('')
            })
            .catch(() => {
                if (!active) return

                setError(
                    'Unable to load examinations. Please check your connection and try again.',
                )
            })
            .finally(() => {
                if (active) {
                    setLoading(false)
                }
            })

        // Ignore responses from a superseded request or an unmounted page.
        return () => {
            active = false
        }
    }, [refreshKey])

    const handleRetry = () => {
        setLoading(true)
        setError('')
        setRefreshKey((previous) => previous + 1)
    }

    const filteredExams = useMemo(() => {
        return exams.filter((exam) => {
            const matchesSearch =
                exam.title.toLowerCase().includes(search.toLowerCase()) ||
                (exam.createdBy ?? '').toLowerCase().includes(search.toLowerCase())

            const matchesStatus =
                statusFilter === 'ALL' || exam.status === statusFilter

            const matchesSubject =
                subjectFilter === 'ALL' || exam.subject === subjectFilter

            return matchesSearch && matchesStatus && matchesSubject
        })
    }, [exams, search, statusFilter, subjectFilter])

    const statusStyles: Record<ExamStatus, string> = {
        DRAFT: 'bg-slate-100 text-slate-700',
        SCHEDULED: 'bg-blue-50 text-blue-700',
        LIVE: 'bg-emerald-50 text-emerald-700',
        COMPLETED: 'bg-purple-50 text-purple-700',
        CANCELLED: 'bg-red-50 text-red-700',
    }

    const subjects = [
        ...new Set(exams.map((exam) => exam.subject).filter(Boolean)),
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

    const summaryCards = [
        { label: 'Total Exams', value: exams.length },
        {
            label: 'Scheduled',
            value: exams.filter((exam) => exam.status === 'SCHEDULED').length,
        },
        {
            label: 'Live Exams',
            value: exams.filter((exam) => exam.status === 'LIVE').length,
        },
        {
            label: 'Completed',
            value: exams.filter((exam) => exam.status === 'COMPLETED').length,
        },
    ]

    return (
        <main className="min-h-screen bg-slate-50 p-5 sm:p-8">
            <div className="mx-auto max-w-7xl">
                <div className="mb-8">
                    <Link
                        to="/admin"
                        className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
                    >
                        <ArrowLeft size={17} />
                        Back to dashboard
                    </Link>

                    <h1 className="text-2xl font-bold text-slate-900">
                        Examination Management
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Monitor examinations created across the platform.
                    </p>
                </div>

                {error && (
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                        <p className="text-sm text-red-700">{error}</p>

                        <button
                            onClick={handleRetry}
                            className="flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                        >
                            <RefreshCw size={15} />
                            Retry
                        </button>
                    </div>
                )}

                <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {summaryCards.map((item) => (
                        <article
                            key={item.label}
                            className="rounded-2xl border border-slate-200 bg-white p-5"
                        >
                            <p className="text-sm text-slate-500">{item.label}</p>
                            <p className="mt-3 text-3xl font-bold text-slate-900">
                                {loading ? '—' : item.value}
                            </p>
                        </article>
                    ))}
                </section>

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <div className="flex flex-col gap-4 border-b border-slate-100 p-5 xl:flex-row xl:items-center xl:justify-between">
                        <div>
                            <h2 className="font-bold text-slate-900">
                                All Examinations
                            </h2>

                            <p className="mt-1 text-xs text-slate-500">
                                {loading
                                    ? 'Loading examinations...'
                                    : `${filteredExams.length} examinations displayed`}
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                                <Search size={17} className="text-slate-400" />
                                <input
                                    type="search"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Search exams or teachers..."
                                    className="w-full text-sm outline-none sm:w-52"
                                />
                            </div>

                            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                                <Filter size={17} className="text-slate-400" />
                                <select
                                    value={statusFilter}
                                    onChange={(event) => setStatusFilter(event.target.value)}
                                    className="bg-transparent text-sm outline-none"
                                >
                                    <option value="ALL">All statuses</option>
                                    <option value="DRAFT">Draft</option>
                                    <option value="SCHEDULED">Scheduled</option>
                                    <option value="LIVE">Live</option>
                                    <option value="COMPLETED">Completed</option>
                                    <option value="CANCELLED">Cancelled</option>
                                </select>
                            </div>

                            <select
                                value={subjectFilter}
                                onChange={(event) => setSubjectFilter(event.target.value)}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                            >
                                <option value="ALL">All subjects</option>
                                {subjects.map((subject) => (
                                    <option key={subject} value={subject}>
                                        {subject}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[850px] text-left">
                            <thead className="bg-slate-50">
                                <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <th className="px-5 py-4">Examination</th>
                                    <th className="px-5 py-4">Created By</th>
                                    <th className="px-5 py-4">Duration</th>
                                    <th className="px-5 py-4">Total Marks</th>
                                    <th className="px-5 py-4">Start Date</th>
                                    <th className="px-5 py-4">Status</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {loading && (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-5 py-12 text-center text-sm text-slate-500"
                                        >
                                            Loading examinations...
                                        </td>
                                    </tr>
                                )}

                                {!loading &&
                                    filteredExams.map((exam) => (
                                        <tr key={exam.id} className="hover:bg-slate-50">
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                                                        <BookOpen size={19} />
                                                    </div>

                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">
                                                            {exam.title}
                                                        </p>
                                                        <p className="text-xs text-slate-500">
                                                            {exam.subject || 'No subject specified'}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="px-5 py-4 text-sm text-slate-600">
                                                {exam.createdBy || '—'}
                                            </td>

                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                                    <Clock size={16} />
                                                    {exam.durationMinutes} min
                                                </div>
                                            </td>

                                            <td className="px-5 py-4 text-sm font-medium text-slate-700">
                                                {exam.totalMarks}
                                            </td>

                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                                    <CalendarDays size={16} />
                                                    {formatDate(exam.startTime)}
                                                </div>
                                            </td>

                                            <td className="px-5 py-4">
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[exam.status]}`}
                                                >
                                                    {exam.status}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}

                                {!loading && !error && filteredExams.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-5 py-12 text-center text-sm text-slate-500"
                                        >
                                            No examinations match your search or filters.
                                        </td>
                                    </tr>
                                )}

                                {!loading && error && exams.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={6}
                                            className="px-5 py-12 text-center text-sm text-slate-500"
                                        >
                                            Examination records could not be displayed.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <p className="mt-4 text-xs text-slate-400">
                    Examination records are fetched from the ExamSphere backend.
                </p>
            </div>
        </main>
    )
}

export default ExamManagement
