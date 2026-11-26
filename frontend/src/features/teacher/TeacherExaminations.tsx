
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
    Bell,
    BookOpen,
    CalendarDays,
    Clock,
    LoaderCircle,
    Menu,
    Plus,
    Pencil,
    RefreshCw,
    Search,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import CreateExamModal from './components/CreateExamModal'
import QuestionAllocationModal from './components/QuestionAllocationModal'
import teacherService from '../../services/teacherService'
import type { ExamResponse, ExamStatus } from '../../types/exam'

function TeacherExaminations() {
    const { user, logout } = useAuth()

    const [exams, setExams] = useState<ExamResponse[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [createModalOpen, setCreateModalOpen] = useState(false)
    const [examToEdit, setExamToEdit] =
        useState<ExamResponse | null>(null)
    const [examToAllocate, setExamToAllocate] =
        useState<ExamResponse | null>(null)
    const [schedulingExamId, setSchedulingExamId] =
        useState<number | null>(null)
    const [actionError, setActionError] = useState('')
    const [successMessage, setSuccessMessage] = useState('')
    const [searchTerm, setSearchTerm] = useState('')
    const [statusFilter, setStatusFilter] = useState('ALL')

    // Manual refresh and retry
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

    // Initial loading: asynchronous updates only
    useEffect(() => {
        let active = true

        void teacherService
            .getMyExams()
            .then((response) => {
                if (!active) return

                setExams(response)
                setError('')
            })
            .catch(() => {
                if (!active) return

                setError(
                    'Unable to load your examinations. Please check your connection and try again.',
                )
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [])

    // Handle teacher logout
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

    // Close mobile navigation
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

    const handleExamCreated = (createdExam: ExamResponse) => {
        setExams((previous) => [
            createdExam,
            ...previous.filter((exam) => exam.id !== createdExam.id),
        ])

        setSearchTerm('')
        setStatusFilter('ALL')
        setCreateModalOpen(false)
        setSuccessMessage(
            `"${createdExam.title}" was created successfully as a draft.`,
        )
    }

    const handleExamUpdated = (updatedExam: ExamResponse) => {
        setExams((previous) =>
            previous.map((exam) =>
                exam.id === updatedExam.id ? updatedExam : exam,
            ),
        )

        setExamToEdit(null)
        setSuccessMessage(
            `"${updatedExam.title}" was updated successfully.`,
        )
    }

    const handleAllocationSaved = () => {
        if (!examToAllocate) return

        setSuccessMessage(
            `Question allocation for "${examToAllocate.title}" was saved successfully. You can now schedule the examination.`,
        )
        setActionError('')
        setExamToAllocate(null)
    }

    const handleScheduleExam = async (exam: ExamResponse) => {
        if (schedulingExamId !== null) return

        const confirmed = window.confirm(
            `Schedule "${exam.title}"? Make sure its start time is in the future and its question allocation is saved.`,
        )

        if (!confirmed) return

        setSchedulingExamId(exam.id)
        setActionError('')
        setSuccessMessage('')

        try {
            const scheduledExam =
                await teacherService.scheduleExam(exam.id)

            setExams((previous) =>
                previous.map((existing) =>
                    existing.id === scheduledExam.id
                        ? scheduledExam
                        : existing,
                ),
            )

            setSuccessMessage(
                `"${scheduledExam.title}" was scheduled successfully.`,
            )
        } catch (err) {
            if (axios.isAxiosError(err)) {
                const response = err.response?.data as
                    | { message?: string; error?: string }
                    | undefined

                setActionError(
                    response?.message ||
                    response?.error ||
                    `Unable to schedule "${exam.title}". Check its question allocation and future start/end times.`,
                )
            } else {
                setActionError(
                    `Unable to schedule "${exam.title}". Please try again.`,
                )
            }
        } finally {
            setSchedulingExamId(null)
        }
    }

    const filteredExams = useMemo(() => {
        const normalizedSearch =
            searchTerm.trim().toLowerCase()

        return exams.filter((exam) => {
            const matchesSearch =
                exam.title.toLowerCase().includes(normalizedSearch) ||
                exam.subject.toLowerCase().includes(normalizedSearch)

            const matchesStatus =
                statusFilter === 'ALL' ||
                exam.status === statusFilter

            return matchesSearch && matchesStatus
        })
    }, [exams, searchTerm, statusFilter])

    const formatDate = (date: string | null) => {
        if (!date) return 'Not scheduled'

        const parsedDate = new Date(date)

        if (Number.isNaN(parsedDate.getTime())) return '—'

        return parsedDate.toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    const statusStyles: Record<ExamStatus, string> = {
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
                            onClose={() =>
                                setMobileMenuOpen(false)
                            }
                        />
                    </div>
                </div>
            )}

            <main className="min-w-0 flex-1">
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
                                My Examinations
                            </h2>

                            <p className="text-xs text-slate-500">
                                Manage and monitor your examinations
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            type="button"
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
                                Examination Management
                            </h1>

                            <p className="mt-2 text-sm text-slate-500">
                                View and manage all examinations
                                you have created.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={() =>
                                    void fetchExams()
                                }
                                disabled={loading}
                                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                <RefreshCw size={16} />
                                Refresh
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setSuccessMessage('')
                                    setActionError('')
                                    setCreateModalOpen(true)
                                }}
                                className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                            >
                                <Plus size={17} />
                                Create Examination
                            </button>
                        </div>
                    </div>

                    {successMessage && (
                        <div
                            role="status"
                            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
                        >
                            <p className="text-sm font-medium text-emerald-800">
                                {successMessage}
                            </p>

                            <button
                                type="button"
                                onClick={() =>
                                    setSuccessMessage('')
                                }
                                className="text-sm font-semibold text-emerald-700 hover:underline"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    {actionError && (
                        <div
                            role="alert"
                            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
                        >
                            <p className="text-sm text-red-700">
                                {actionError}
                            </p>

                            <button
                                type="button"
                                onClick={() =>
                                    setActionError('')
                                }
                                className="text-sm font-semibold text-red-700 hover:underline"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    <div className="mb-6 grid gap-4 sm:grid-cols-2">
                        <article className="rounded-2xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-slate-500">
                                    Total Examinations
                                </p>

                                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                    <BookOpen size={21} />
                                </div>
                            </div>

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {loading ? '—' : exams.length}
                            </p>
                        </article>

                        <article className="rounded-2xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-slate-500">
                                    Scheduled Examinations
                                </p>

                                <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
                                    <CalendarDays size={21} />
                                </div>
                            </div>

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {loading
                                    ? '—'
                                    : exams.filter(
                                        (exam) =>
                                            exam.status === 'SCHEDULED',
                                    ).length}
                            </p>
                        </article>
                    </div>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">
                            <div>
                                <h2 className="font-bold text-slate-900">
                                    All Examinations
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    {loading
                                        ? 'Loading examination records...'
                                        : `${filteredExams.length} of ${exams.length} examinations`}
                                </p>
                            </div>

                            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                                <div className="relative">
                                    <Search
                                        size={17}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={(event) =>
                                            setSearchTerm(event.target.value)
                                        }
                                        placeholder="Search examinations..."
                                        className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 sm:w-64"
                                    />
                                </div>

                                <select
                                    value={statusFilter}
                                    onChange={(event) =>
                                        setStatusFilter(event.target.value)
                                    }
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500"
                                >
                                    <option value="ALL">
                                        All statuses
                                    </option>
                                    <option value="DRAFT">
                                        Draft
                                    </option>
                                    <option value="SCHEDULED">
                                        Scheduled
                                    </option>
                                    <option value="LIVE">
                                        Live
                                    </option>
                                    <option value="COMPLETED">
                                        Completed
                                    </option>
                                    <option value="CANCELLED">
                                        Cancelled
                                    </option>
                                </select>
                            </div>
                        </div>

                        {error && (
                            <div className="m-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                                <p className="text-sm text-red-700">
                                    {error}
                                </p>

                                <button
                                    type="button"
                                    onClick={() =>
                                        void fetchExams()
                                    }
                                    className="text-sm font-semibold text-red-700 hover:underline"
                                >
                                    Try again
                                </button>
                            </div>
                        )}

                        {loading ? (
                            <div className="p-12 text-center text-sm text-slate-500">
                                Loading your examinations...
                            </div>
                        ) : error && exams.length === 0 ? (
                            <div className="p-12 text-center text-sm text-slate-500">
                                Examination records could not be displayed.
                            </div>
                        ) : filteredExams.length === 0 ? (
                            <div className="p-12 text-center">
                                <BookOpen
                                    className="mx-auto text-slate-300"
                                    size={38}
                                />

                                <p className="mt-3 font-semibold text-slate-700">
                                    {exams.length === 0
                                        ? 'No examinations yet'
                                        : 'No matching examinations'}
                                </p>

                                <p className="mt-1 text-sm text-slate-500">
                                    {exams.length === 0
                                        ? 'Your examinations will appear here when you create them.'
                                        : 'Try changing your search or status filter.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1050px] text-left">
                                    <thead className="bg-slate-50">
                                        <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            <th className="px-5 py-4">
                                                Examination
                                            </th>
                                            <th className="px-5 py-4">
                                                Duration
                                            </th>
                                            <th className="px-5 py-4">
                                                Total Marks
                                            </th>
                                            <th className="px-5 py-4">
                                                Start Date
                                            </th>
                                            <th className="px-5 py-4">
                                                Selection
                                            </th>
                                            <th className="px-5 py-4">
                                                Status
                                            </th>
                                            <th className="px-5 py-4">
                                                Actions
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-100">
                                        {filteredExams.map((exam) => (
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
                                                    {exam.totalMarks}
                                                </td>

                                                <td className="px-5 py-4 text-sm text-slate-600">
                                                    {formatDate(exam.startTime)}
                                                </td>

                                                <td className="px-5 py-4 text-sm text-slate-600">
                                                    {exam.selectionMode}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[exam.status]}`}
                                                    >
                                                        {exam.status}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    {exam.status === 'DRAFT' ? (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSuccessMessage('')
                                                                    setActionError('')
                                                                    setExamToEdit(exam)
                                                                }}
                                                                disabled={
                                                                    schedulingExamId === exam.id
                                                                }
                                                                className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                                                                aria-label={`Edit ${exam.title}`}
                                                            >
                                                                <Pencil size={14} />
                                                                Edit
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSuccessMessage('')
                                                                    setActionError('')
                                                                    setExamToAllocate(exam)
                                                                }}
                                                                disabled={
                                                                    schedulingExamId === exam.id
                                                                }
                                                                className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                                                                aria-label={`Configure Questions for ${exam.title}`}
                                                            >
                                                                <BookOpen size={14} />
                                                                Configure Questions
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    void handleScheduleExam(exam)
                                                                }
                                                                disabled={
                                                                    schedulingExamId !== null
                                                                }
                                                                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                                                aria-label={`Schedule ${exam.title}`}
                                                            >
                                                                {schedulingExamId === exam.id ? (
                                                                    <LoaderCircle
                                                                        size={14}
                                                                        className="animate-spin"
                                                                    />
                                                                ) : (
                                                                    <CalendarDays size={14} />
                                                                )}
                                                                {schedulingExamId === exam.id
                                                                    ? 'Scheduling...'
                                                                    : 'Schedule'}
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs text-slate-400">
                                                            —
                                                        </span>
                                                    )}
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

            {createModalOpen && (
                <CreateExamModal
                    onClose={() => setCreateModalOpen(false)}
                    onCreated={handleExamCreated}
                />
            )}

            {examToEdit && (
                <CreateExamModal
                    key={examToEdit.id}
                    examToEdit={examToEdit}
                    onClose={() => setExamToEdit(null)}
                    onCreated={handleExamCreated}
                    onUpdated={handleExamUpdated}
                />
            )}

            {examToAllocate && (
                <QuestionAllocationModal
                    key={examToAllocate.id}
                    exam={examToAllocate}
                    onClose={() => setExamToAllocate(null)}
                    onSaved={handleAllocationSaved}
                />
            )}
        </div>
    )
}

export default TeacherExaminations
