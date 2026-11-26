
import { useEffect, useState } from 'react'
import {
    Activity,
    ArrowRight,
    Clock3,
    Eye,
    Loader2,
    PlayCircle,
    RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import studentExamService, {
    type StudentAttemptSummary,
    type StudentAttemptStatus,
} from '../../services/studentExamService'

const statusStyles: Record<StudentAttemptStatus, string> = {
    IN_PROGRESS: 'bg-blue-50 text-blue-700',
    SUBMITTED: 'bg-emerald-50 text-emerald-700',
    EXPIRED: 'bg-amber-50 text-amber-700',
}

function formatDate(value: string | null): string {
    if (!value) return '—'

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

function StudentHistory() {
    const [attempts, setAttempts] = useState<
        StudentAttemptSummary[]
    >([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)

    useEffect(() => {
        let active = true

        void studentExamService
            .getMyAttempts()
            .then((data) => {
                if (!active) return

                setAttempts(
                    [...data].sort(
                        (a, b) =>
                            new Date(b.startedAt).getTime() -
                            new Date(a.startedAt).getTime(),
                    ),
                )
                setError('')
            })
            .catch(() => {
                if (active) {
                    setError('Unable to load your attempt history.')
                }
            })
            .finally(() => {
                if (active) setLoading(false)
            })

        return () => {
            active = false
        }
    }, [refreshKey])

    const refresh = () => {
        setLoading(true)
        setError('')
        setRefreshKey((previous) => previous + 1)
    }

    const completedCount = attempts.filter(
        (attempt) =>
            attempt.status === 'SUBMITTED' ||
            attempt.status === 'EXPIRED',
    ).length

    return (
        <main className="mx-auto max-w-7xl p-5 sm:p-8">
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold text-blue-600">
                        Student Activity
                    </p>

                    <h1 className="mt-2 text-3xl font-bold text-slate-900">
                        Attempt History
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Track examination attempts and resume
                        eligible unfinished examinations.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={refresh}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            <div className="mb-7 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <Activity size={22} className="text-blue-600" />
                    <p className="mt-4 text-3xl font-bold text-slate-900">
                        {loading ? '—' : attempts.length}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                        Total Attempts
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <Clock3 size={22} className="text-violet-600" />
                    <p className="mt-4 text-3xl font-bold text-slate-900">
                        {loading ? '—' : completedCount}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                        Completed or Expired
                    </p>
                </div>
            </div>

            {loading ? (
                <div
                    role="status"
                    className="flex items-center justify-center gap-3 rounded-2xl bg-white p-12 text-slate-500"
                >
                    <Loader2 size={20} className="animate-spin" />
                    Loading attempts...
                </div>
            ) : error ? (
                <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 p-6"
                >
                    <p className="text-sm text-red-700">{error}</p>
                    <button
                        onClick={refresh}
                        className="mt-4 font-semibold text-red-700 underline"
                    >
                        Try Again
                    </button>
                </div>
            ) : attempts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                    <Activity
                        size={40}
                        className="mx-auto text-slate-300"
                    />

                    <h2 className="mt-4 font-semibold text-slate-900">
                        No attempts yet
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                        Your attempts will appear here after
                        starting an examination.
                    </p>

                    <Link
                        to="/student/exams"
                        className="mt-5 inline-flex items-center gap-2 font-semibold text-blue-600"
                    >
                        My Examinations
                        <ArrowRight size={17} />
                    </Link>
                </div>
            ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                    {attempts.map((attempt) => {
                        const completed =
                            attempt.status === 'SUBMITTED' ||
                            attempt.status === 'EXPIRED'

                        const progress =
                            attempt.questionsLoaded > 0
                                ? Math.min(
                                    100,
                                    Math.round(
                                        (attempt.answersSaved /
                                            attempt.questionsLoaded) *
                                        100,
                                    ),
                                )
                                : 0

                        return (
                            <article
                                key={attempt.attemptId}
                                className="rounded-2xl border border-slate-200 bg-white p-6"
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <span
                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[attempt.status]
                                            }`}
                                    >
                                        {attempt.status}
                                    </span>

                                    <span className="text-xs text-slate-500">
                                        Attempt #{attempt.attemptId}
                                    </span>
                                </div>

                                <h2 className="mt-5 text-lg font-bold text-slate-900">
                                    {attempt.examTitle}
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Exam #{attempt.examId}
                                    {' · '}
                                    {attempt.selectionMode}
                                </p>

                                <div className="mt-6">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-slate-500">
                                            Answers Saved
                                        </span>

                                        <span className="font-semibold text-slate-900">
                                            {attempt.answersSaved} /{' '}
                                            {attempt.questionsLoaded}
                                        </span>
                                    </div>

                                    <div
                                        role="progressbar"
                                        aria-label="Answers saved"
                                        aria-valuenow={progress}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"
                                    >
                                        <div
                                            className="h-full rounded-full bg-blue-600"
                                            style={{ width: `${progress}%` }}
                                        />
                                    </div>

                                    <p className="mt-2 text-xs text-slate-500">
                                        {progress}% of loaded questions answered
                                    </p>
                                </div>

                                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5">
                                    <div>
                                        <p className="text-xs text-slate-500">
                                            Started
                                        </p>

                                        <p className="mt-1 text-sm font-medium">
                                            {formatDate(attempt.startedAt)}
                                        </p>
                                    </div>

                                    <div>
                                        <p className="text-xs text-slate-500">
                                            {completed ? 'Submitted' : 'Deadline'}
                                        </p>

                                        <p className="mt-1 text-sm font-medium">
                                            {formatDate(
                                                completed
                                                    ? attempt.submittedAt
                                                    : attempt.deadlineAt,
                                            )}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-6">
                                    {attempt.resumable ? (
                                        <Link
                                            to={`/student/attempts/${attempt.attemptId}`}
                                            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                                        >
                                            <PlayCircle size={18} />
                                            Resume Examination
                                        </Link>
                                    ) : completed ? (
                                        <Link
                                            to={`/student/results/${attempt.attemptId}`}
                                            className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                                        >
                                            <Eye size={18} />
                                            View Result
                                        </Link>
                                    ) : (
                                        <p className="rounded-xl bg-amber-50 px-4 py-3 text-center text-sm text-amber-700">
                                            Attempt No Longer Resumable
                                        </p>
                                    )}
                                </div>
                            </article>
                        )
                    })}
                </div>
            )}
        </main>
    )
}

export default StudentHistory
