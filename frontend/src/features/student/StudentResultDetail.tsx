
import { useEffect, useState } from 'react'
import {
    AlertCircle,
    ArrowLeft,
    Award,
    CalendarDays,
    CheckCircle2,
    Clock3,
    Loader2,
    RefreshCw,
} from 'lucide-react'
import {
    Link,
    useParams,
} from 'react-router-dom'

import studentExamService, {
    type StudentAttemptResult,
} from '../../services/studentExamService'

interface ResultState {
    attemptId: number | null
    result: StudentAttemptResult | null
    error: string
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

function StudentResultDetail() {
    const { attemptId } = useParams<{
        attemptId: string
    }>()

    const parsedAttemptId = Number(attemptId)

    const validAttemptId =
        Number.isSafeInteger(parsedAttemptId) &&
        parsedAttemptId > 0

    const [resultState, setResultState] =
        useState<ResultState>({
            attemptId: null,
            result: null,
            error: '',
        })

    const [refreshKey, setRefreshKey] = useState(0)

    useEffect(() => {
        if (!validAttemptId) return

        let active = true

        void studentExamService
            .getResult(parsedAttemptId)
            .then((result) => {
                if (!active) return

                setResultState({
                    attemptId: parsedAttemptId,
                    result,
                    error: '',
                })
            })
            .catch(() => {
                if (!active) return

                setResultState({
                    attemptId: parsedAttemptId,
                    result: null,
                    error:
                        'Unable to load this result. Check your account and try again.',
                })
            })

        return () => {
            active = false
        }
    }, [parsedAttemptId, validAttemptId, refreshKey])

    const retry = () => {
        setResultState({
            attemptId: null,
            result: null,
            error: '',
        })
        setRefreshKey((previous) => previous + 1)
    }

    if (!validAttemptId) {
        return (
            <main className="mx-auto max-w-4xl p-8">
                <p className="text-red-600">
                    Invalid examination attempt ID.
                </p>

                <Link
                    to="/student/results"
                    className="mt-4 inline-block text-blue-600 underline"
                >
                    Back to Results
                </Link>
            </main>
        )
    }

    const loading =
        resultState.attemptId !== parsedAttemptId

    const result = resultState.result

    return (
        <main className="mx-auto max-w-4xl p-5 sm:p-8">
            <Link
                to="/student/results"
                className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-blue-600"
            >
                <ArrowLeft size={18} />
                Back to Results
            </Link>

            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold text-violet-600">
                        Examination Performance
                    </p>

                    <h1 className="mt-2 text-3xl font-bold text-slate-900">
                        Examination Result
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Attempt #{parsedAttemptId}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={retry}
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 disabled:opacity-50"
                >
                    <RefreshCw size={17} />
                    Refresh
                </button>
            </div>

            {loading ? (
                <div
                    role="status"
                    className="flex items-center justify-center gap-3 rounded-2xl bg-white p-12 text-slate-500"
                >
                    <Loader2
                        size={20}
                        className="animate-spin"
                    />
                    Loading examination result...
                </div>
            ) : resultState.error ? (
                <div
                    role="alert"
                    className="rounded-2xl border border-red-200 bg-red-50 p-6"
                >
                    <AlertCircle
                        size={26}
                        className="text-red-600"
                    />

                    <p className="mt-3 text-sm text-red-700">
                        {resultState.error}
                    </p>

                    <button
                        type="button"
                        onClick={retry}
                        className="mt-4 font-semibold text-red-700 underline"
                    >
                        Try Again
                    </button>
                </div>
            ) : result ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="border-b border-slate-100 p-8 text-center">
                        {result.status === 'EXPIRED' ? (
                            <Clock3
                                size={50}
                                className="mx-auto text-amber-600"
                            />
                        ) : (
                            <CheckCircle2
                                size={50}
                                className="mx-auto text-emerald-600"
                            />
                        )}

                        <h2 className="mt-5 text-2xl font-bold text-slate-900">
                            {result.examTitle}
                        </h2>

                        <p className="mt-2 text-sm text-slate-500">
                            Exam #{result.examId}
                        </p>

                        <span
                            className={`mt-4 inline-flex rounded-full px-4 py-2 text-xs font-semibold ${result.status === 'EXPIRED'
                                    ? 'bg-amber-100 text-amber-700'
                                    : 'bg-emerald-100 text-emerald-700'
                                }`}
                        >
                            {result.status}
                        </span>
                    </div>

                    <div className="p-6 sm:p-8">
                        <div className="rounded-2xl bg-blue-50 p-7 text-center">
                            <Award
                                size={27}
                                className="mx-auto text-blue-600"
                            />

                            <p className="mt-3 text-sm text-blue-700">
                                Final Score
                            </p>

                            <p className="mt-3 text-4xl font-bold text-blue-900">
                                {result.score} / {result.totalMarks}
                            </p>

                            <p className="mt-3 text-2xl font-bold text-blue-700">
                                {result.percentage.toFixed(2)}%
                            </p>
                        </div>

                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            <div className="rounded-xl border border-slate-200 p-5">
                                <p className="flex items-center gap-2 text-sm text-slate-500">
                                    <CalendarDays size={17} />
                                    Started At
                                </p>

                                <p className="mt-3 font-semibold text-slate-900">
                                    {formatDate(result.startedAt)}
                                </p>
                            </div>

                            <div className="rounded-xl border border-slate-200 p-5">
                                <p className="flex items-center gap-2 text-sm text-slate-500">
                                    <CalendarDays size={17} />
                                    Submitted At
                                </p>

                                <p className="mt-3 font-semibold text-slate-900">
                                    {formatDate(result.submittedAt)}
                                </p>
                            </div>
                        </div>

                        <p className="mt-6 rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-600">
                            {result.message}
                        </p>

                        <p className="mt-4 text-center text-xs text-slate-500">
                            This result is read-only. Submitted
                            examination answers cannot be changed.
                        </p>
                    </div>
                </div>
            ) : null}
        </main>
    )
}

export default StudentResultDetail
