
import { useEffect, useState } from 'react'
import {
    ArrowRight,
    Award,
    CalendarDays,
    Eye,
    Loader2,
    RefreshCw,
    Trophy,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import studentExamService, {
    type StudentAttemptResult,
} from '../../services/studentExamService'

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

function StudentResults() {
    const [results, setResults] = useState<
        StudentAttemptResult[]
    >([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)

    useEffect(() => {
        let active = true

        void studentExamService
            .getMyResults()
            .then((data) => {
                if (!active) return

                setResults(
                    [...data].sort(
                        (a, b) =>
                            new Date(
                                b.submittedAt ?? b.startedAt,
                            ).getTime() -
                            new Date(
                                a.submittedAt ?? a.startedAt,
                            ).getTime(),
                    ),
                )
                setError('')
            })
            .catch(() => {
                if (active) {
                    setError('Unable to load examination results.')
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

    const averagePercentage =
        results.length > 0
            ? results.reduce(
                (total, result) => total + result.percentage,
                0,
            ) / results.length
            : 0

    return (
        <main className="mx-auto max-w-7xl p-5 sm:p-8">
            <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                    <p className="text-sm font-semibold text-violet-600">
                        Performance
                    </p>

                    <h1 className="mt-2 text-3xl font-bold text-slate-900">
                        My Results
                    </h1>

                    <p className="mt-2 text-sm text-slate-500">
                        Review completed examinations, marks,
                        and performance.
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

            <section className="mb-7 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <Trophy size={24} className="text-violet-600" />

                    <p className="mt-4 text-3xl font-bold text-slate-900">
                        {loading ? '—' : results.length}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                        Completed Results
                    </p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6">
                    <Award size={24} className="text-blue-600" />

                    <p className="mt-4 text-3xl font-bold text-slate-900">
                        {loading
                            ? '—'
                            : `${averagePercentage.toFixed(2)}%`}
                    </p>

                    <p className="mt-1 text-sm text-slate-500">
                        Average Percentage
                    </p>
                </div>
            </section>

            {loading ? (
                <div
                    role="status"
                    className="flex items-center justify-center gap-3 rounded-2xl bg-white p-12 text-slate-500"
                >
                    <Loader2 size={20} className="animate-spin" />
                    Loading results...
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
            ) : results.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                    <Award
                        size={42}
                        className="mx-auto text-slate-300"
                    />

                    <h2 className="mt-4 font-semibold text-slate-900">
                        No results available
                    </h2>

                    <p className="mt-2 text-sm text-slate-500">
                        Your scores will appear after completing
                        an examination.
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
                    {results.map((result) => (
                        <article
                            key={result.attemptId}
                            className="rounded-2xl border border-slate-200 bg-white p-6"
                        >
                            <div className="flex justify-between gap-3">
                                <span
                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${result.status === 'EXPIRED'
                                            ? 'bg-amber-100 text-amber-700'
                                            : 'bg-emerald-100 text-emerald-700'
                                        }`}
                                >
                                    {result.status}
                                </span>

                                <span className="text-xs text-slate-500">
                                    Attempt #{result.attemptId}
                                </span>
                            </div>

                            <h2 className="mt-5 text-lg font-bold text-slate-900">
                                {result.examTitle}
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Exam #{result.examId}
                            </p>

                            <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-5">
                                <div>
                                    <p className="text-xs text-slate-500">
                                        Final Score
                                    </p>

                                    <p className="mt-2 text-xl font-bold text-slate-900">
                                        {result.score} / {result.totalMarks}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-500">
                                        Percentage
                                    </p>

                                    <p className="mt-2 text-xl font-bold text-blue-700">
                                        {result.percentage.toFixed(2)}%
                                    </p>
                                </div>
                            </div>

                            <p className="mt-5 flex items-center gap-2 text-sm text-slate-500">
                                <CalendarDays size={16} />
                                {formatDate(
                                    result.submittedAt ?? result.startedAt,
                                )}
                            </p>

                            <Link
                                to={`/student/results/${result.attemptId}`}
                                className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                            >
                                <Eye size={18} />
                                View Full Result
                            </Link>
                        </article>
                    ))}
                </div>
            )}
        </main>
    )
}

export default StudentResults
