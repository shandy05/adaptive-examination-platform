
import { useEffect, useMemo, useState } from 'react'
import {
    Activity,
    BarChart3,
    BookOpen,
    ClipboardCheck,
    Loader2,
    Menu,
    RefreshCw,
    Search,
    X,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import teacherService from '../../services/teacherService'
import api from '../../services/api'
import type { ExamResponse } from '../../types/exam'

export type ReportMode = 'results' | 'analytics'

type DataRow = Record<string, unknown>

interface ReportData {
    examId: number
    mode: ReportMode
    error: string
    students: DataRow[]
    overview: DataRow
    questions: DataRow[]
    difficulty: DataRow[]
}

interface Props {
    mode: ReportMode
}

function asRecord(value: unknown): DataRow {
    if (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
    ) {
        return value as DataRow
    }

    return {}
}

function asRows(value: unknown): DataRow[] {
    if (!Array.isArray(value)) {
        return []
    }

    return value.filter(
        (item): item is DataRow =>
            item !== null &&
            typeof item === 'object' &&
            !Array.isArray(item),
    )
}

function stringValue(
    row: DataRow,
    ...keys: string[]
): string {
    for (const key of keys) {
        const value = row[key]

        if (
            typeof value === 'string' &&
            value.trim().length > 0
        ) {
            return value
        }
    }

    return '—'
}

function numberValue(
    row: DataRow,
    ...keys: string[]
): number | null {
    for (const key of keys) {
        const value = row[key]

        if (
            typeof value === 'number' &&
            Number.isFinite(value)
        ) {
            return value
        }
    }

    return null
}

function formatNumber(
    value: number | null,
    digits = 0,
): string {
    return value === null
        ? '—'
        : value.toFixed(digits)
}

interface ResultDisplay {
    label: string
    className: string
    completed: boolean
}

function getResultDisplay(
    student: DataRow,
): ResultDisplay {
    const status = stringValue(
        student,
        'status',
    ).toUpperCase()

    if (status === 'IN_PROGRESS') {
        return {
            label: 'IN PROGRESS',
            className:
                'bg-blue-50 text-blue-700',
            completed: false,
        }
    }

    if (status === 'EXPIRED') {
        return {
            label: 'EXPIRED',
            className:
                'bg-amber-50 text-amber-700',
            completed: true,
        }
    }

    if (status === 'SUBMITTED') {
        if (student.passed === true) {
            return {
                label: 'PASSED',
                className:
                    'bg-emerald-50 text-emerald-700',
                completed: true,
            }
        }

        return {
            label: 'FAILED',
            className:
                'bg-red-50 text-red-700',
            completed: true,
        }
    }

    return {
        label: 'PENDING',
        className:
            'bg-slate-100 text-slate-600',
        completed: false,
    }
}

function TeacherReportsPage({ mode }: Props) {
    const { user, logout } = useAuth()

    const [mobileMenuOpen, setMobileMenuOpen] =
        useState(false)

    const [exams, setExams] =
        useState<ExamResponse[]>([])

    const [examsLoading, setExamsLoading] =
        useState(true)

    const [examsError, setExamsError] =
        useState('')

    const [selectedExamId, setSelectedExamId] =
        useState<number | null>(null)

    const [report, setReport] =
        useState<ReportData | null>(null)

    const [refreshKey, setRefreshKey] =
        useState(0)

    const [search, setSearch] =
        useState('')

    /*
     * Load the authenticated teacher's exams.
     */
    useEffect(() => {
        let active = true

        void teacherService
            .getMyExams()
            .then((data) => {
                if (!active) {
                    return
                }

                setExams(data)
                setExamsError('')

                setSelectedExamId((previous) => {
                    if (
                        previous !== null &&
                        data.some(
                            (exam) => exam.id === previous,
                        )
                    ) {
                        return previous
                    }

                    return data[0]?.id ?? null
                })
            })
            .catch(() => {
                if (active) {
                    setExamsError(
                        'Unable to load your examinations.',
                    )
                }
            })
            .finally(() => {
                if (active) {
                    setExamsLoading(false)
                }
            })

        return () => {
            active = false
        }
    }, [])

    /*
     * Load the report for the selected exam.
     */
    useEffect(() => {
        if (selectedExamId === null) {
            return
        }

        let active = true

        const examId = selectedExamId

        const basePath =
            `/analytics/exams/${examId}`

        const loadReport =
            async (): Promise<ReportData> => {
                if (mode === 'results') {
                    const response = await api.get<unknown>(
                        `${basePath}/students`,
                    )

                    return {
                        examId,
                        mode,
                        error: '',
                        students: asRows(response.data),
                        overview: {},
                        questions: [],
                        difficulty: [],
                    }
                }

                const [
                    overviewResponse,
                    questionsResponse,
                    difficultyResponse,
                ] = await Promise.all([
                    api.get<unknown>(
                        `${basePath}/overview`,
                    ),
                    api.get<unknown>(
                        `${basePath}/questions`,
                    ),
                    api.get<unknown>(
                        `${basePath}/difficulty`,
                    ),
                ])

                return {
                    examId,
                    mode,
                    error: '',
                    students: [],
                    overview: asRecord(
                        overviewResponse.data,
                    ),
                    questions: asRows(
                        questionsResponse.data,
                    ),
                    difficulty: asRows(
                        difficultyResponse.data,
                    ),
                }
            }

        void loadReport()
            .then((data) => {
                if (active) {
                    setReport(data)
                }
            })
            .catch(() => {
                if (!active) {
                    return
                }

                setReport({
                    examId,
                    mode,
                    error:
                        'Unable to load this report. Verify examination access and try again.',
                    students: [],
                    overview: {},
                    questions: [],
                    difficulty: [],
                })
            })

        return () => {
            active = false
        }
    }, [selectedExamId, mode, refreshKey])

    /*
     * Preserve teacher sidebar logout behavior.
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

    const currentReport =
        report?.examId === selectedExamId &&
            report?.mode === mode
            ? report
            : null

    const reportLoading =
        selectedExamId !== null &&
        currentReport === null

    const filteredStudents = useMemo(() => {
        if (!currentReport) {
            return []
        }

        const query = search
            .trim()
            .toLowerCase()

        return currentReport.students.filter(
            (student) => {
                const name = stringValue(
                    student,
                    'studentName',
                )

                const email = stringValue(
                    student,
                    'studentEmail',
                )

                return (
                    name.toLowerCase().includes(query) ||
                    email.toLowerCase().includes(query)
                )
            },
        )
    }, [currentReport, search])

    const selectedExam = exams.find(
        (exam) => exam.id === selectedExamId,
    )

    const title =
        mode === 'results'
            ? 'Student Results'
            : 'Examination Analytics'

    const refresh = () => {
        setReport(null)
        setRefreshKey(
            (previous) => previous + 1,
        )
    }

    const overview =
        currentReport?.overview ?? {}

    const metrics = [
        {
            label: 'Assigned Students',
            value: formatNumber(
                numberValue(
                    overview,
                    'assignedStudents',
                ),
            ),
        },
        {
            label: 'Total Attempts',
            value: formatNumber(
                numberValue(
                    overview,
                    'totalAttempts',
                ),
            ),
        },
        {
            label: 'Average Score',
            value: formatNumber(
                numberValue(
                    overview,
                    'averageScore',
                ),
                2,
            ),
        },
        {
            label: 'Completion Rate',
            value: (() => {
                const value = numberValue(
                    overview,
                    'completionRate',
                )

                return value === null
                    ? '—'
                    : `${value.toFixed(1)}%`
            })(),
        },
        {
            label: 'Highest Score',
            value: formatNumber(
                numberValue(
                    overview,
                    'highestScore',
                ),
                2,
            ),
        },
        {
            label: 'Lowest Score',
            value: formatNumber(
                numberValue(
                    overview,
                    'lowestScore',
                ),
                2,
            ),
        },
    ]

    return (
        <div className="flex min-h-screen bg-slate-50">
            <div className="hidden lg:block">
                <TeacherSidebar />
            </div>

            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Close navigation"
                        onClick={() =>
                            setMobileMenuOpen(false)
                        }
                        className="absolute inset-0 bg-slate-950/40"
                    />

                    <div className="relative h-full w-72 max-w-[85vw] bg-white shadow-xl">
                        <button
                            type="button"
                            aria-label="Close menu"
                            onClick={() =>
                                setMobileMenuOpen(false)
                            }
                            className="absolute right-3 top-3 z-10 rounded-lg p-2 text-slate-500"
                        >
                            <X size={19} />
                        </button>

                        <TeacherSidebar
                            onClose={() =>
                                setMobileMenuOpen(false)
                            }
                        />
                    </div>
                </div>
            )}

            <main className="min-w-0 flex-1">
                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            aria-label="Open navigation"
                            onClick={() =>
                                setMobileMenuOpen(true)
                            }
                            className="rounded-lg p-2 text-slate-600 lg:hidden"
                        >
                            <Menu size={22} />
                        </button>

                        <div>
                            <h1 className="text-lg font-bold text-slate-900">
                                {title}
                            </h1>

                            <p className="text-xs text-slate-500">
                                Teacher Reporting Center
                            </p>
                        </div>
                    </div>

                    <span className="hidden text-sm font-medium text-slate-600 sm:block">
                        {user?.fullName}
                    </span>
                </header>

                <div className="mx-auto max-w-7xl p-5 sm:p-8">
                    <div className="mb-7">
                        <h2 className="text-2xl font-bold text-slate-900">
                            {title}
                        </h2>

                        <p className="mt-2 text-sm text-slate-500">
                            {mode === 'results'
                                ? 'Review individual student examination performance.'
                                : 'Explore examination participation, scores, and question performance.'}
                        </p>
                    </div>

                    <div className="mb-7 flex flex-wrap gap-3 border-b border-slate-200 pb-4">
                        <Link
                            to="/teacher/results"
                            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold ${mode === 'results'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white text-slate-600 hover:bg-slate-100'
                                }`}
                        >
                            <ClipboardCheck size={18} />
                            Results
                        </Link>

                        <Link
                            to="/teacher/analytics"
                            className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold ${mode === 'analytics'
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-white text-slate-600 hover:bg-slate-100'
                                }`}
                        >
                            <BarChart3 size={18} />
                            Analytics
                        </Link>
                    </div>

                    <section className="mb-7 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                        <div className="flex flex-wrap items-end gap-4">
                            <div className="min-w-0 flex-1">
                                <label
                                    htmlFor="report-exam"
                                    className="mb-2 block text-sm font-semibold text-slate-700"
                                >
                                    Select Examination
                                </label>

                                <select
                                    id="report-exam"
                                    value={selectedExamId ?? ''}
                                    disabled={
                                        examsLoading ||
                                        exams.length === 0
                                    }
                                    onChange={(event) => {
                                        const value =
                                            Number(event.target.value)

                                        setSelectedExamId(value)
                                        setReport(null)
                                        setSearch('')
                                    }}
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-500"
                                >
                                    {exams.length === 0 && (
                                        <option value="">
                                            No examinations
                                        </option>
                                    )}

                                    {exams.map((exam) => (
                                        <option
                                            key={exam.id}
                                            value={exam.id}
                                        >
                                            {exam.title} — {exam.status}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <button
                                type="button"
                                onClick={refresh}
                                disabled={
                                    examsLoading ||
                                    selectedExamId === null ||
                                    reportLoading
                                }
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                <RefreshCw size={17} />
                                Refresh
                            </button>
                        </div>

                        {selectedExam && (
                            <p className="mt-3 text-xs text-slate-500">
                                Subject: {selectedExam.subject}
                                {' · '}
                                Examination #{selectedExam.id}
                            </p>
                        )}
                    </section>

                    {examsLoading ? (
                        <div
                            role="status"
                            className="flex items-center justify-center gap-3 rounded-2xl bg-white p-12 text-sm text-slate-500"
                        >
                            <Loader2
                                className="animate-spin"
                                size={20}
                            />
                            Loading examinations...
                        </div>
                    ) : examsError ? (
                        <p
                            role="alert"
                            className="rounded-xl bg-red-50 p-5 text-sm text-red-700"
                        >
                            {examsError}
                        </p>
                    ) : exams.length === 0 ? (
                        <div className="rounded-2xl bg-white p-12 text-center">
                            <BookOpen
                                size={38}
                                className="mx-auto text-slate-300"
                            />

                            <p className="mt-4 font-semibold text-slate-800">
                                No examinations available
                            </p>

                            <p className="mt-2 text-sm text-slate-500">
                                Create an examination to view reports.
                            </p>
                        </div>
                    ) : reportLoading ? (
                        <div
                            role="status"
                            className="flex items-center justify-center gap-3 rounded-2xl bg-white p-12 text-sm text-slate-500"
                        >
                            <Loader2
                                className="animate-spin"
                                size={20}
                            />
                            Loading report...
                        </div>
                    ) : currentReport?.error ? (
                        <div
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
                        >
                            {currentReport.error}
                        </div>
                    ) : mode === 'results' ? (
                        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">
                                <div>
                                    <h3 className="font-bold text-slate-900">
                                        Student Performance
                                    </h3>

                                    <p className="mt-1 text-xs text-slate-500">
                                        {filteredStudents.length} student records
                                    </p>
                                </div>

                                <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2">
                                    <Search
                                        size={17}
                                        className="text-slate-400"
                                    />

                                    <input
                                        type="search"
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                        placeholder="Search students"
                                        className="w-44 text-sm outline-none"
                                    />
                                </div>
                            </div>

                            {filteredStudents.length === 0 ? (
                                <div className="p-12 text-center text-sm text-slate-500">
                                    No student results match this
                                    examination or search.
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[800px] text-left">
                                        <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                                            <tr>
                                                <th className="px-5 py-4">
                                                    Student
                                                </th>
                                                <th className="px-5 py-4">
                                                    Attempt
                                                </th>
                                                <th className="px-5 py-4">
                                                    Status
                                                </th>
                                                <th className="px-5 py-4">
                                                    Score
                                                </th>
                                                <th className="px-5 py-4">
                                                    Percentage
                                                </th>
                                                <th className="px-5 py-4">
                                                    Result
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-slate-100">
                                            {filteredStudents.map(
                                                (student, index) => {
                                                    const display =
                                                        getResultDisplay(student)

                                                    const score = numberValue(
                                                        student,
                                                        'score',
                                                    )

                                                    const totalMarks = numberValue(
                                                        student,
                                                        'totalMarks',
                                                    )

                                                    const percentage = numberValue(
                                                        student,
                                                        'percentage',
                                                    )

                                                    const attemptId = numberValue(
                                                        student,
                                                        'attemptId',
                                                    )

                                                    const studentId = numberValue(
                                                        student,
                                                        'studentId',
                                                    )

                                                    return (
                                                        <tr
                                                            key={`${studentId ?? 'student'}-${attemptId ?? index}`}
                                                        >
                                                            <td className="px-5 py-4">
                                                                <p className="text-sm font-semibold text-slate-800">
                                                                    {stringValue(
                                                                        student,
                                                                        'studentName',
                                                                    )}
                                                                </p>

                                                                <p className="mt-1 text-xs text-slate-500">
                                                                    {stringValue(
                                                                        student,
                                                                        'studentEmail',
                                                                    )}
                                                                </p>
                                                            </td>

                                                            <td className="px-5 py-4 text-sm text-slate-600">
                                                                {attemptId === null
                                                                    ? '—'
                                                                    : `#${attemptId}`}
                                                            </td>

                                                            <td className="px-5 py-4 text-sm text-slate-600">
                                                                {stringValue(
                                                                    student,
                                                                    'status',
                                                                )}
                                                            </td>

                                                            <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                                                                {display.completed
                                                                    ? `${formatNumber(score, 2)} / ${formatNumber(totalMarks, 2)}`
                                                                    : '—'}
                                                            </td>

                                                            <td className="px-5 py-4 text-sm font-semibold text-blue-700">
                                                                {display.completed &&
                                                                    percentage !== null
                                                                    ? `${percentage.toFixed(2)}%`
                                                                    : '—'}
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                <span
                                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${display.className}`}
                                                                >
                                                                    {display.label}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    )
                                                },
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    ) : (
                        <div className="space-y-7">
                            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {metrics.map((metric) => (
                                    <article
                                        key={metric.label}
                                        className="rounded-2xl border border-slate-200 bg-white p-5"
                                    >
                                        <div className="flex items-center gap-2 text-sm text-slate-500">
                                            <Activity size={17} />
                                            {metric.label}
                                        </div>

                                        <p className="mt-4 text-3xl font-bold text-slate-900">
                                            {metric.value}
                                        </p>
                                    </article>
                                ))}
                            </section>

                            <section className="rounded-2xl border border-slate-200 bg-white p-6">
                                <h3 className="text-lg font-bold text-slate-900">
                                    Difficulty Performance
                                </h3>

                                <p className="mt-2 text-sm text-slate-500">
                                    Accuracy by question difficulty.
                                </p>

                                <div className="mt-6 space-y-5">
                                    {currentReport?.difficulty.length === 0 && (
                                        <p className="text-sm text-slate-500">
                                            No difficulty performance data available.
                                        </p>
                                    )}

                                    {currentReport?.difficulty.map(
                                        (item, index) => {
                                            const accuracy = numberValue(
                                                item,
                                                'accuracyPercentage',
                                                'accuracyRate',
                                                'accuracy',
                                            )

                                            const width =
                                                accuracy === null
                                                    ? 0
                                                    : Math.max(
                                                        0,
                                                        Math.min(100, accuracy),
                                                    )

                                            return (
                                                <div key={index}>
                                                    <div className="flex justify-between gap-3 text-sm">
                                                        <span className="font-semibold text-slate-800">
                                                            {stringValue(
                                                                item,
                                                                'difficulty',
                                                            )}
                                                        </span>

                                                        <span className="text-slate-500">
                                                            {accuracy === null
                                                                ? 'No accuracy data'
                                                                : `${accuracy.toFixed(2)}%`}
                                                        </span>
                                                    </div>

                                                    <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                                                        <div
                                                            className="h-full rounded-full bg-blue-600"
                                                            style={{
                                                                width: `${width}%`,
                                                            }}
                                                        />
                                                    </div>
                                                </div>
                                            )
                                        },
                                    )}
                                </div>
                            </section>

                            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="border-b border-slate-100 p-6">
                                    <h3 className="text-lg font-bold text-slate-900">
                                        Question Accuracy
                                    </h3>

                                    <p className="mt-2 text-sm text-slate-500">
                                        Performance for individual
                                        examination questions.
                                    </p>
                                </div>

                                {currentReport?.questions.length === 0 ? (
                                    <p className="p-8 text-sm text-slate-500">
                                        No question accuracy data available.
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[650px] text-left">
                                            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                                                <tr>
                                                    <th className="px-5 py-4">
                                                        Question
                                                    </th>

                                                    <th className="px-5 py-4">
                                                        Difficulty
                                                    </th>

                                                    <th className="px-5 py-4">
                                                        Accuracy
                                                    </th>
                                                </tr>
                                            </thead>

                                            <tbody className="divide-y divide-slate-100">
                                                {currentReport?.questions.map(
                                                    (question, index) => {
                                                        const accuracy =
                                                            numberValue(
                                                                question,
                                                                'accuracyPercentage',
                                                                'accuracyRate',
                                                                'accuracy',
                                                            )

                                                        return (
                                                            <tr key={index}>
                                                                <td className="max-w-md px-5 py-4 text-sm text-slate-800">
                                                                    {stringValue(
                                                                        question,
                                                                        'questionText',
                                                                    )}
                                                                </td>

                                                                <td className="px-5 py-4 text-sm text-slate-600">
                                                                    {stringValue(
                                                                        question,
                                                                        'difficulty',
                                                                    )}
                                                                </td>

                                                                <td className="px-5 py-4 text-sm font-semibold text-blue-700">
                                                                    {accuracy === null
                                                                        ? '—'
                                                                        : `${accuracy.toFixed(2)}%`}
                                                                </td>
                                                            </tr>
                                                        )
                                                    },
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        </div>
                    )}
                </div>
            </main>
        </div>
    )
}

export default TeacherReportsPage
