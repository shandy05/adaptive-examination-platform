
import { useEffect, useState } from 'react'
import {
    BookOpen,
    CalendarDays,
    Clock3,
    Eye,
    Loader2,
    PlayCircle,
    RefreshCw,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import studentExamService, {
    type StudentExamAssignment,
    type StudentAttemptSummary,
    type StudentExamStatus,
} from '../../services/studentExamService'

const examStatusStyles: Record<StudentExamStatus, string> = {
    DRAFT: 'bg-slate-100 text-slate-700',
    SCHEDULED: 'bg-blue-100 text-blue-700',
    LIVE: 'bg-emerald-100 text-emerald-700',
    COMPLETED: 'bg-violet-100 text-violet-700',
    CANCELLED: 'bg-red-100 text-red-700',
}

function formatDate(value: string | null): string {
    if (!value) return 'Not scheduled'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) return '—'

    return date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

function StudentDashboard() {
    const navigate = useNavigate()

    const [assignments, setAssignments] = useState<
        StudentExamAssignment[]
    >([])
    const [attempts, setAttempts] = useState<
        StudentAttemptSummary[]
    >([])

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [startError, setStartError] = useState('')
    const [startingExamId, setStartingExamId] =
        useState<number | null>(null)
    const [refreshKey, setRefreshKey] = useState(0)

    useEffect(() => {
        let active = true

        void Promise.all([
            studentExamService.getMyAssignments(),
            studentExamService.getMyAttempts(),
        ])
            .then(([loadedAssignments, loadedAttempts]) => {
                if (!active) return

                setAssignments(loadedAssignments)
                setAttempts(loadedAttempts)
                setError('')
            })
            .catch(() => {
                if (!active) return

                setError(
                    'Unable to load your examinations. Please try again.',
                )
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [refreshKey])

    const handleRefresh = () => {
        setLoading(true)
        setError('')
        setStartError('')
        setRefreshKey((previous) => previous + 1)
    }

    const handleStartExam = async (examId: number) => {
        if (startingExamId !== null) return

        setStartError('')
        setStartingExamId(examId)

        try {
            const attempt =
                await studentExamService.startAttempt(examId)

            navigate(`/student/attempts/${attempt.attemptId}`)
        } catch {
            setStartError(
                'Unable to start this examination. Check its availability and try again.',
            )
        } finally {
            setStartingExamId(null)
        }
    }

    const liveCount = assignments.filter(
        (assignment) =>
            assignment.examStatus === 'LIVE' &&
            assignment.active,
    ).length

    const scheduledCount = assignments.filter(
        (assignment) =>
            assignment.examStatus === 'SCHEDULED',
    ).length

    return (
        <main className="mx-auto max-w-7xl p-5 sm:p-8">
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold text-blue-600">
                        Examination Center
                    </p>

                    <h1 className="mt-2 text-3xl font-bold text-slate-900">
                        My Examinations
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        View assigned examinations, schedules, and
                        available attempts.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={handleRefresh}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            <section className="mb-7 grid gap-4 sm:grid-cols-3">
                {[
                    {
                        label: 'Assigned Exams',
                        value: assignments.length,
                    },
                    {
                        label: 'Live Exams',
                        value: liveCount,
                    },
                    {
                        label: 'Scheduled Exams',
                        value: scheduledCount,
                    },
                ].map((stat) => (
                    <div
                        key={stat.label}
                        className="rounded-2xl border border-slate-200 bg-white p-5"
                    >
                        <p className="text-sm text-slate-500">
                            {stat.label}
                        </p>

                        <p className="mt-3 text-3xl font-bold text-slate-900">
                            {loading ? '—' : stat.value}
                        </p>
                    </div>
                ))}
            </section>

            {startError && (
                <div
                    role="alert"
                    className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                >
                    {startError}
                </div>
            )}

            {loading ? (
                <div
                    role="status"
                    className="flex items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-12 text-slate-500"
                >
                    <Loader2 className="animate-spin" size={20} />
                    Loading examinations...
                </div>
            ) : error ? (
                <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 p-6"
                >
                    <p className="text-sm text-red-700">{error}</p>

                    <button
                        onClick={handleRefresh}
                        className="mt-4 text-sm font-semibold text-red-700 underline"
                    >
                        Try Again
                    </button>
                </div>
            ) : assignments.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                    <BookOpen
                        size={42}
                        className="mx-auto text-slate-300"
                    />

                    <h2 className="mt-4 font-semibold text-slate-900">
                        No assigned examinations
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                        Examinations assigned by your teachers
                        will appear here.
                    </p>
                </div>
            ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                    {assignments.map((assignment) => {
                        const attempt = attempts.find(
                            (item) => item.examId === assignment.examId,
                        )

                        const completed =
                            attempt?.status === 'SUBMITTED' ||
                            attempt?.status === 'EXPIRED'

                        const canResume =
                            attempt?.resumable === true

                        const canStart =
                            assignment.examStatus === 'LIVE' &&
                            assignment.active &&
                            !attempt

                        const isStarting =
                            startingExamId === assignment.examId

                        return (
                            <article
                                key={assignment.assignmentId}
                                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                        <BookOpen size={24} />
                                    </div>

                                    <span
                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${examStatusStyles[assignment.examStatus]
                                            }`}
                                    >
                                        {assignment.examStatus}
                                    </span>
                                </div>

                                <h2 className="mt-5 text-lg font-bold text-slate-900">
                                    {assignment.examTitle}
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    {assignment.examSubject}
                                    {' · '}
                                    Exam #{assignment.examId}
                                </p>

                                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
                                    <div>
                                        <p className="text-xs text-slate-500">
                                            Duration
                                        </p>
                                        <p className="mt-1 font-semibold text-slate-900">
                                            {assignment.durationMinutes} minutes
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">
                                            Total Marks
                                        </p>
                                        <p className="mt-1 font-semibold text-slate-900">
                                            {assignment.totalMarks}
                                        </p>
                                    </div>

                                    <div className="col-span-2 flex items-start gap-2">
                                        <CalendarDays
                                            size={17}
                                            className="mt-0.5 text-slate-400"
                                        />
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Starts
                                            </p>
                                            <p className="text-sm font-medium text-slate-800">
                                                {formatDate(assignment.startTime)}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="col-span-2 flex items-start gap-2">
                                        <Clock3
                                            size={17}
                                            className="mt-0.5 text-slate-400"
                                        />
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                Ends
                                            </p>
                                            <p className="text-sm font-medium text-slate-800">
                                                {formatDate(assignment.endTime)}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-6">
                                    {completed && attempt ? (
                                        <Link
                                            to={`/student/results/${attempt.attemptId}`}
                                            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                                        >
                                            <Eye size={18} />
                                            View Result
                                        </Link>
                                    ) : canResume && attempt ? (
                                        <Link
                                            to={`/student/attempts/${attempt.attemptId}`}
                                            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                                        >
                                            <PlayCircle size={18} />
                                            Resume Examination
                                        </Link>
                                    ) : attempt?.status === 'IN_PROGRESS' ? (
                                        <p className="rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-semibold text-amber-700">
                                            Attempt No Longer Resumable
                                        </p>
                                    ) : canStart ? (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                void handleStartExam(assignment.examId)
                                            }
                                            disabled={startingExamId !== null}
                                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                        >
                                            {isStarting ? (
                                                <Loader2
                                                    size={18}
                                                    className="animate-spin"
                                                />
                                            ) : (
                                                <PlayCircle size={18} />
                                            )}

                                            {isStarting
                                                ? 'Opening Examination...'
                                                : 'Start Examination'}
                                        </button>
                                    ) : (
                                        <p className="rounded-xl bg-slate-100 px-4 py-3 text-center text-sm font-medium text-slate-600">
                                            Examination Not Currently Available
                                        </p>
                                    )}
                                </div>
                            </article>
                        )
                    })}
                </div>
            )}

            <div className="mt-8 flex flex-wrap gap-4 text-sm">
                <Link
                    to="/student/history"
                    className="font-semibold text-blue-600 hover:underline"
                >
                    View Attempt History
                </Link>

                <Link
                    to="/student/results"
                    className="font-semibold text-blue-600 hover:underline"
                >
                    View My Results
                </Link>
            </div>
        </main>
    )
}

export default StudentDashboard
