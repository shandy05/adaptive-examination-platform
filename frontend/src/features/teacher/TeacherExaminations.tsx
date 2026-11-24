
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
    Bell,
    BookOpen,
    CalendarDays,
    CheckCircle2,
    Clock,
    ListChecks,
    Menu,
    Pencil,
    Plus,
    RefreshCw,
    Search,
    X,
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

    const [examForAllocation, setExamForAllocation] =
        useState<ExamResponse | null>(null)

    const [examToSchedule, setExamToSchedule] =
        useState<ExamResponse | null>(null)

    const [scheduling, setScheduling] = useState(false)
    const [scheduleError, setScheduleError] = useState('')

    const [successMessage, setSuccessMessage] = useState('')
    const [searchTerm, setSearchTerm] = useState('')
    const [statusFilter, setStatusFilter] = useState('ALL')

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

    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileMenuOpen(false)

                if (!scheduling) {
                    setExamToSchedule(null)
                    setScheduleError('')
                }
            }
        }

        window.addEventListener('keydown', handleEscape)

        return () => {
            window.removeEventListener('keydown', handleEscape)
        }
    }, [scheduling])

    const handleExamCreated = (createdExam: ExamResponse) => {
        setExams((previous) => [
            createdExam,
            ...previous.filter(
                (exam) => exam.id !== createdExam.id,
            ),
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
                exam.id === updatedExam.id
                    ? updatedExam
                    : exam,
            ),
        )

        setExamToEdit(null)

        setSuccessMessage(
            `"${updatedExam.title}" was updated successfully.`,
        )
    }

    const handleAllocationSaved = () => {
        if (!examForAllocation) {
            return
        }

        const examTitle = examForAllocation.title

        setExamForAllocation(null)

        setSuccessMessage(
            `Question allocation for "${examTitle}" was saved successfully.`,
        )
    }

    const openScheduleConfirmation = (exam: ExamResponse) => {
        if (exam.status !== 'DRAFT') {
            return
        }

        setSuccessMessage('')
        setScheduleError('')
        setExamToSchedule(exam)
    }

    const closeScheduleConfirmation = () => {
        if (scheduling) {
            return
        }

        setExamToSchedule(null)
        setScheduleError('')
    }

    const handleScheduleExam = async () => {
        if (
            !examToSchedule ||
            examToSchedule.status !== 'DRAFT' ||
            scheduling
        ) {
            return
        }

        const examId = examToSchedule.id
        const examTitle = examToSchedule.title

        try {
            setScheduling(true)
            setScheduleError('')

            const updatedExam =
                await teacherService.scheduleExam(examId)

            setExams((previous) =>
                previous.map((exam) =>
                    exam.id === examId
                        ? updatedExam
                        : exam,
                ),
            )

            setExamToSchedule(null)

            setSuccessMessage(
                `"${examTitle}" was scheduled successfully.`,
            )

            await fetchExams()
        } catch (err: unknown) {
            let message =
                'Unable to schedule this examination. Please try again.'

            if (axios.isAxiosError(err)) {
                const data: unknown = err.response?.data

                if (
                    typeof data === 'object' &&
                    data !== null &&
                    'error' in data &&
                    typeof data.error === 'string'
                ) {
                    message = data.error
                } else if (
                    typeof data === 'object' &&
                    data !== null &&
                    'message' in data &&
                    typeof data.message === 'string'
                ) {
                    message = data.message
                } else if (!err.response) {
                    message =
                        'Cannot connect to the server. Check that the backend is running.'
                }
            }

            setScheduleError(message)
        } finally {
            setScheduling(false)
        }
    }

    const filteredExams = useMemo(() => {
        const normalizedSearch = searchTerm.trim().toLowerCase()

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
                            onClose={() => setMobileMenuOpen(false)}
                        />
                    </div>
                </div>
            )}

            <main className="min-w-0 flex-1">
                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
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
                                View and manage all examinations you have created.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={() => void fetchExams()}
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
                                onClick={() => setSuccessMessage('')}
                                className="text-sm font-semibold text-emerald-700 hover:underline"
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
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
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
                                    onClick={() => void fetchExams()}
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
                                                                    setExamToEdit(exam)
                                                                }}
                                                                className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                                                aria-label={`Edit ${exam.title}`}
                                                            >
                                                                <Pencil size={14} />
                                                                Edit
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setSuccessMessage('')
                                                                    setExamForAllocation(exam)
                                                                }}
                                                                className="inline-flex items-center gap-2 rounded-lg border border-purple-200 px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-50"
                                                                aria-label={`Allocate questions for ${exam.title}`}
                                                            >
                                                                <ListChecks size={14} />
                                                                Questions
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    openScheduleConfirmation(exam)
                                                                }
                                                                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700"
                                                                aria-label={`Schedule ${exam.title}`}
                                                            >
                                                                <CalendarDays size={14} />
                                                                Schedule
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

            {examForAllocation && (
                <QuestionAllocationModal
                    key={examForAllocation.id}
                    exam={examForAllocation}
                    onClose={() => setExamForAllocation(null)}
                    onSaved={handleAllocationSaved}
                />
            )}

            {examToSchedule && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"
                    role="presentation"
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="schedule-exam-title"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                                    <CalendarDays size={24} />
                                </div>

                                <div>
                                    <h2
                                        id="schedule-exam-title"
                                        className="text-lg font-bold text-slate-900"
                                    >
                                        Schedule Examination
                                    </h2>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Confirm examination scheduling
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={closeScheduleConfirmation}
                                disabled={scheduling}
                                aria-label="Close schedule confirmation"
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <p className="mt-6 text-sm text-slate-600">
                            Are you sure you want to schedule
                            {' '}
                            <span className="font-semibold text-slate-900">
                                {examToSchedule.title}
                            </span>
                            ?
                        </p>

                        <div className="mt-4 space-y-3 rounded-xl bg-slate-50 p-4">
                            <div className="flex justify-between gap-4 text-sm">
                                <span className="text-slate-500">
                                    Subject
                                </span>
                                <span className="font-semibold text-slate-800">
                                    {examToSchedule.subject}
                                </span>
                            </div>

                            <div className="flex justify-between gap-4 text-sm">
                                <span className="text-slate-500">
                                    Selection
                                </span>
                                <span className="font-semibold text-slate-800">
                                    {examToSchedule.selectionMode}
                                </span>
                            </div>

                            <div className="flex justify-between gap-4 text-sm">
                                <span className="text-slate-500">
                                    Total Marks
                                </span>
                                <span className="font-semibold text-slate-800">
                                    {examToSchedule.totalMarks}
                                </span>
                            </div>

                            <div className="flex justify-between gap-4 text-sm">
                                <span className="text-slate-500">
                                    Start
                                </span>
                                <span className="text-right font-semibold text-slate-800">
                                    {formatDate(examToSchedule.startTime)}
                                </span>
                            </div>

                            <div className="flex justify-between gap-4 text-sm">
                                <span className="text-slate-500">
                                    End
                                </span>
                                <span className="text-right font-semibold text-slate-800">
                                    {formatDate(examToSchedule.endTime)}
                                </span>
                            </div>
                        </div>

                        <p className="mt-4 text-xs text-slate-500">
                            The server will validate the question allocation
                            and examination settings before scheduling.
                        </p>

                        {scheduleError && (
                            <div
                                role="alert"
                                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                            >
                                {scheduleError}
                            </div>
                        )}

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={closeScheduleConfirmation}
                                disabled={scheduling}
                                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={() => void handleScheduleExam()}
                                disabled={scheduling}
                                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                {scheduling ? (
                                    <>
                                        <RefreshCw
                                            size={16}
                                            className="animate-spin"
                                        />
                                        Scheduling...
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 size={16} />
                                        Confirm Schedule
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default TeacherExaminations
