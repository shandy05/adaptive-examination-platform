
import { useEffect, useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'

import {
    Activity,
    AlertCircle,
    Award,
    BookOpen,
    CalendarDays,
    Clock3,
    Eye,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    LogOut,
    PlayCircle,
    RefreshCw,
    ShieldCheck,
    Trophy,
    UserRound,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'

import studentExamService, {
    type StudentAttemptResult,
    type StudentAttemptStatus,
    type StudentAttemptSummary,
    type StudentExamAssignment,
    type StudentExamStatus,
} from '../../services/studentExamService'

const examStatusStyles: Record<
    StudentExamStatus,
    {
        label: string
        className: string
        description: string
    }
> = {
    DRAFT: {
        label: 'Draft',
        className: 'bg-slate-100 text-slate-700',
        description: 'This examination is not scheduled yet.',
    },
    SCHEDULED: {
        label: 'Scheduled',
        className: 'bg-amber-100 text-amber-700',
        description: 'This examination has not started yet.',
    },
    LIVE: {
        label: 'Live',
        className: 'bg-emerald-100 text-emerald-700',
        description: 'This examination is currently available.',
    },
    COMPLETED: {
        label: 'Completed',
        className: 'bg-blue-100 text-blue-700',
        description: 'The examination window has ended.',
    },
    CANCELLED: {
        label: 'Cancelled',
        className: 'bg-red-100 text-red-700',
        description: 'This examination has been cancelled.',
    },
}

const attemptStatusStyles: Record<
    StudentAttemptStatus,
    {
        label: string
        className: string
    }
> = {
    IN_PROGRESS: {
        label: 'In Progress',
        className: 'bg-blue-100 text-blue-700',
    },
    SUBMITTED: {
        label: 'Submitted',
        className: 'bg-emerald-100 text-emerald-700',
    },
    EXPIRED: {
        label: 'Expired',
        className: 'bg-red-100 text-red-700',
    },
}

function formatDateTime(
    value: string | null | undefined,
): string {
    if (!value) {
        return 'Not available'
    }

    return value.replace('T', ' ').slice(0, 16)
}

function getApiErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as
            | { message?: string }
            | undefined

        if (data?.message) {
            return data.message
        }

        if (error.response?.status === 401) {
            return 'Your session has expired. Please sign in again.'
        }

        if (error.response?.status === 403) {
            return 'You are not authorized to start this examination.'
        }

        if (error.response?.status === 409) {
            return 'This examination attempt is already completed or unavailable.'
        }
    }

    return 'Unable to start the examination. Please try again.'
}

function getProgressPercentage(
    attempt: StudentAttemptSummary,
): number {
    if (attempt.questionsLoaded <= 0) {
        return 0
    }

    return Math.min(
        100,
        Math.round(
            (attempt.answersSaved / attempt.questionsLoaded) *
            100,
        ),
    )
}

function StudentDashboard() {
    const navigate = useNavigate()
    const { user, logout } = useAuth()

    const [assignments, setAssignments] = useState<
        StudentExamAssignment[]
    >([])

    const [attempts, setAttempts] = useState<
        StudentAttemptSummary[]
    >([])

    const [results, setResults] = useState<
        StudentAttemptResult[]
    >([])

    const [loadingAssignments, setLoadingAssignments] =
        useState(true)

    const [loadingAttempts, setLoadingAttempts] =
        useState(true)

    const [loadingResults, setLoadingResults] =
        useState(true)

    const [assignmentsError, setAssignmentsError] =
        useState('')

    const [attemptsError, setAttemptsError] = useState('')
    const [resultsError, setResultsError] = useState('')
    const [startError, setStartError] = useState('')

    const [refreshKey, setRefreshKey] = useState(0)

    const [startingExamId, setStartingExamId] =
        useState<number | null>(null)

    // Load assignments, attempts, and results independently.
    useEffect(() => {
        let active = true

        const loadDashboard = async () => {
            setLoadingAssignments(true)
            setLoadingAttempts(true)
            setLoadingResults(true)

            setAssignmentsError('')
            setAttemptsError('')
            setResultsError('')

            const [
                assignmentsResponse,
                attemptsResponse,
                resultsResponse,
            ] = await Promise.allSettled([
                studentExamService.getMyAssignments(),
                studentExamService.getMyAttempts(),
                studentExamService.getMyResults(),
            ])

            if (!active) {
                return
            }

            if (assignmentsResponse.status === 'fulfilled') {
                setAssignments(
                    [...assignmentsResponse.value].sort(
                        (a, b) =>
                            b.assignedAt.localeCompare(a.assignedAt),
                    ),
                )
            } else {
                setAssignments([])
                setAssignmentsError(
                    'Unable to load your assigned examinations.',
                )
            }

            if (attemptsResponse.status === 'fulfilled') {
                setAttempts(
                    [...attemptsResponse.value].sort(
                        (a, b) =>
                            b.startedAt.localeCompare(a.startedAt),
                    ),
                )
            } else {
                setAttempts([])
                setAttemptsError(
                    'Unable to load your examination attempts.',
                )
            }

            if (resultsResponse.status === 'fulfilled') {
                setResults(
                    [...resultsResponse.value].sort((a, b) => {
                        const dateA = a.submittedAt ?? a.startedAt
                        const dateB = b.submittedAt ?? b.startedAt

                        return dateB.localeCompare(dateA)
                    }),
                )
            } else {
                setResults([])
                setResultsError(
                    'Unable to load your examination results.',
                )
            }

            setLoadingAssignments(false)
            setLoadingAttempts(false)
            setLoadingResults(false)
        }

        void loadDashboard()

        return () => {
            active = false
        }
    }, [refreshKey])

    const handleLogout = () => {
        logout()
        navigate('/login', { replace: true })
    }

    const refreshDashboard = () => {
        setStartError('')
        setRefreshKey((previous) => previous + 1)
    }

    const handleViewResult = (attemptId: number) => {
        navigate(`/student/attempts/${attemptId}`)
    }

    // Resume directly: this does not create a new attempt.
    const handleResumeAttempt = (attemptId: number) => {
        navigate(`/student/attempts/${attemptId}`)
    }

    const handleStartExam = async (
        assignment: StudentExamAssignment,
    ) => {
        if (
            assignment.examStatus !== 'LIVE' ||
            !assignment.active ||
            startingExamId !== null
        ) {
            return
        }

        const confirmed = window.confirm(
            `Enter "${assignment.examTitle}"?\n\n` +
            `Duration: ${assignment.durationMinutes} minutes\n` +
            `Total Marks: ${assignment.totalMarks}\n\n` +
            'Starting a new attempt begins the examination timer.',
        )

        if (!confirmed) {
            return
        }

        setStartError('')
        setStartingExamId(assignment.examId)

        try {
            const attempt =
                await studentExamService.startAttempt(
                    assignment.examId,
                )

            if (
                attempt.status !== 'IN_PROGRESS' ||
                !attempt.attemptId
            ) {
                setStartError(
                    'The examination attempt is unavailable.',
                )
                return
            }

            navigate(`/student/attempts/${attempt.attemptId}`)
        } catch (requestError) {
            setStartError(getApiErrorMessage(requestError))
        } finally {
            setStartingExamId(null)
        }
    }

    const completedAttempts = results.length

    const activeAttempts = attempts.filter(
        (attempt) =>
            attempt.status === 'IN_PROGRESS' &&
            attempt.resumable,
    ).length

    const scheduledExams = assignments.filter(
        (assignment) =>
            assignment.examStatus === 'SCHEDULED',
    ).length

    const averagePercentage =
        completedAttempts > 0
            ? results.reduce(
                (total, result) =>
                    total + result.percentage,
                0,
            ) / completedAttempts
            : 0

    const stats = [
        {
            title: 'Assigned Exams',
            value: assignments.length,
            icon: BookOpen,
            className: 'bg-blue-50 text-blue-600',
            loading: loadingAssignments,
        },
        {
            title: 'Scheduled Exams',
            value: scheduledExams,
            icon: CalendarDays,
            className: 'bg-amber-50 text-amber-600',
            loading: loadingAssignments,
        },
        {
            title: 'Active Attempts',
            value: activeAttempts,
            icon: Activity,
            className: 'bg-emerald-50 text-emerald-600',
            loading: loadingAttempts,
        },
        {
            title: 'Completed Attempts',
            value: completedAttempts,
            icon: Trophy,
            className: 'bg-violet-50 text-violet-600',
            loading: loadingResults,
        },
    ]

    return (
        <div className="flex min-h-screen bg-slate-50">
            {/* Sidebar */}
            <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
                <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-7">
                    <div className="rounded-xl bg-blue-600 p-3 text-white">
                        <GraduationCap size={24} />
                    </div>

                    <div>
                        <h1 className="text-xl font-bold text-slate-900">
                            ExamSphere
                        </h1>
                        <p className="text-xs text-slate-500">
                            Student Portal
                        </p>
                    </div>
                </div>

                <nav className="flex-1 space-y-2 px-4 py-6">
                    <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Main Menu
                    </p>

                    {[
                        {
                            label: 'Dashboard',
                            href: '#dashboard',
                            icon: LayoutDashboard,
                        },
                        {
                            label: 'My Examinations',
                            href: '#my-examinations',
                            icon: BookOpen,
                        },
                        {
                            label: 'My Attempts',
                            href: '#my-attempts',
                            icon: Activity,
                        },
                        {
                            label: 'My Results',
                            href: '#my-results',
                            icon: Trophy,
                        },
                    ].map((item) => {
                        const Icon = item.icon

                        return (
                            <a
                                key={item.label}
                                href={item.href}
                                className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 transition hover:bg-blue-50 hover:text-blue-700"
                            >
                                <Icon size={19} />
                                {item.label}
                            </a>
                        )
                    })}
                </nav>

                <div className="border-t border-slate-100 p-4">
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50"
                    >
                        <LogOut size={19} />
                        Sign Out
                    </button>
                </div>
            </aside>

            <div className="min-w-0 flex-1" id="dashboard">
                {/* Header */}
                <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-5 lg:px-8">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900">
                            Student Dashboard
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Examinations, attempts, and results
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="rounded-full bg-blue-100 p-3 text-blue-700">
                            <GraduationCap size={20} />
                        </div>

                        <div className="hidden sm:block">
                            <p className="text-sm font-semibold text-slate-900">
                                {user?.fullName ?? 'Student'}
                            </p>
                            <p className="text-xs text-slate-500">
                                Student Account
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={handleLogout}
                            aria-label="Sign out"
                            className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 lg:hidden"
                        >
                            <LogOut size={20} />
                        </button>
                    </div>
                </header>

                <main className="mx-auto max-w-7xl space-y-8 p-6 lg:p-8">
                    {/* Welcome */}
                    <section className="rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-700 p-7 text-white shadow-lg lg:p-9">
                        <p className="text-sm font-medium text-blue-100">
                            Welcome to ExamSphere
                        </p>

                        <h2 className="mt-3 text-2xl font-bold lg:text-3xl">
                            Hello, {user?.fullName ?? 'Student'}!
                        </h2>

                        <p className="mt-3 max-w-xl text-sm leading-6 text-blue-100">
                            Start examinations, track ongoing attempts,
                            and review your completed results.
                        </p>
                    </section>

                    {/* Statistics */}
                    <section>
                        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900">
                                    Examination Overview
                                </h3>
                                <p className="mt-1 text-sm text-slate-500">
                                    Your examination activity
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={refreshDashboard}
                                disabled={
                                    loadingAssignments ||
                                    loadingAttempts ||
                                    loadingResults ||
                                    startingExamId !== null
                                }
                                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                <RefreshCw size={16} />
                                Refresh
                            </button>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                            {stats.map((stat) => {
                                const Icon = stat.icon

                                return (
                                    <div
                                        key={stat.title}
                                        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                                    >
                                        <div
                                            className={`inline-flex rounded-xl p-3 ${stat.className}`}
                                        >
                                            <Icon size={22} />
                                        </div>

                                        <p className="mt-4 text-3xl font-bold text-slate-900">
                                            {stat.loading ? '—' : stat.value}
                                        </p>

                                        <p className="mt-1 text-sm text-slate-500">
                                            {stat.title}
                                        </p>
                                    </div>
                                )
                            })}
                        </div>
                    </section>

                    {/* Account */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div className="mb-5 flex items-center gap-3">
                            <ShieldCheck
                                size={22}
                                className="text-blue-600"
                            />
                            <h3 className="text-lg font-semibold text-slate-900">
                                My Account
                            </h3>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-3">
                            <div>
                                <p className="text-xs text-slate-500">
                                    Full Name
                                </p>
                                <p className="mt-1 font-semibold text-slate-900">
                                    {user?.fullName ?? '—'}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">
                                    Email Address
                                </p>
                                <p className="mt-1 break-all font-semibold text-slate-900">
                                    {user?.email ?? '—'}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs text-slate-500">
                                    Account Role
                                </p>
                                <span className="mt-1 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                                    {user?.role ?? 'STUDENT'}
                                </span>
                            </div>
                        </div>
                    </section>

                    {/* Assigned Examinations */}
                    <section
                        id="my-examinations"
                        className="scroll-mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                        <div className="border-b border-slate-100 p-6">
                            <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                                <BookOpen size={21} className="text-blue-600" />
                                My Assigned Examinations
                            </h3>
                            <p className="mt-1 text-sm text-slate-500">
                                View your schedules and enter available examinations.
                            </p>
                        </div>

                        {startError && (
                            <div
                                role="alert"
                                className="m-6 rounded-xl bg-red-50 p-4 text-sm text-red-700"
                            >
                                {startError}
                            </div>
                        )}

                        {loadingAssignments ? (
                            <div className="p-10 text-center text-sm text-slate-500">
                                Loading assigned examinations...
                            </div>
                        ) : assignmentsError ? (
                            <div
                                role="alert"
                                className="m-6 rounded-xl bg-red-50 p-5 text-sm text-red-700"
                            >
                                {assignmentsError}
                            </div>
                        ) : assignments.length === 0 ? (
                            <div className="px-6 py-14 text-center text-slate-500">
                                No assigned examinations yet.
                            </div>
                        ) : (
                            <div className="grid gap-5 p-6 lg:grid-cols-2">
                                {assignments.map((assignment) => {
                                    const status =
                                        examStatusStyles[assignment.examStatus]

                                    const existingAttempt = attempts.find(
                                        (attempt) =>
                                            attempt.examId === assignment.examId,
                                    )

                                    const completedResult = results.find(
                                        (result) =>
                                            result.examId === assignment.examId,
                                    )

                                    const completedAttempt =
                                        existingAttempt?.status === 'SUBMITTED' ||
                                        existingAttempt?.status === 'EXPIRED'

                                    const canResume =
                                        existingAttempt?.resumable === true

                                    const isLive =
                                        assignment.examStatus === 'LIVE' &&
                                        assignment.active

                                    const isStarting =
                                        startingExamId === assignment.examId

                                    return (
                                        <article
                                            key={assignment.assignmentId}
                                            className="rounded-xl border border-slate-200 p-5 transition hover:border-blue-200 hover:shadow-sm"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                                    <BookOpen size={22} />
                                                </div>

                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                                                >
                                                    {status.label}
                                                </span>
                                            </div>

                                            <h4 className="mt-5 text-lg font-semibold text-slate-900">
                                                {assignment.examTitle}
                                            </h4>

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

                                                <div>
                                                    <p className="text-xs text-slate-500">
                                                        Start Time
                                                    </p>
                                                    <p className="mt-1 text-sm font-medium text-slate-900">
                                                        {formatDateTime(assignment.startTime)}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-slate-500">
                                                        End Time
                                                    </p>
                                                    <p className="mt-1 text-sm font-medium text-slate-900">
                                                        {formatDateTime(assignment.endTime)}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                                    <UserRound size={17} />
                                                    Assigned by {assignment.assignedByName}
                                                </div>

                                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                                    <CalendarDays size={17} />
                                                    Assigned on{' '}
                                                    {formatDateTime(assignment.assignedAt)}
                                                </div>
                                            </div>

                                            <p className="mt-5 rounded-lg bg-slate-50 px-4 py-3 text-xs leading-5 text-slate-600">
                                                {completedResult || completedAttempt
                                                    ? 'You have completed this examination.'
                                                    : canResume
                                                        ? 'You have an ongoing attempt that can be resumed.'
                                                        : status.description}
                                            </p>

                                            <div className="mt-5">
                                                {completedResult || completedAttempt ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleViewResult(
                                                                completedResult?.attemptId ??
                                                                existingAttempt!.attemptId,
                                                            )
                                                        }
                                                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                                                    >
                                                        <Eye size={18} />
                                                        View Result
                                                    </button>
                                                ) : canResume ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleResumeAttempt(
                                                                existingAttempt!.attemptId,
                                                            )
                                                        }
                                                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                                                    >
                                                        <PlayCircle size={18} />
                                                        Resume Examination
                                                    </button>
                                                ) : existingAttempt?.status ===
                                                    'IN_PROGRESS' ? (
                                                    <div className="rounded-xl bg-amber-50 px-5 py-3 text-center text-sm font-semibold text-amber-700">
                                                        Attempt No Longer Resumable
                                                    </div>
                                                ) : isLive ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void handleStartExam(assignment)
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
                                                    <div className="rounded-xl bg-slate-100 px-5 py-3 text-center text-sm font-semibold text-slate-500">
                                                        Examination Unavailable
                                                    </div>
                                                )}
                                            </div>
                                        </article>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    {/* NEW: My Attempts */}
                    <section
                        id="my-attempts"
                        className="scroll-mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-6">
                            <div>
                                <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                                    <Activity
                                        size={22}
                                        className="text-blue-600"
                                    />
                                    My Attempts
                                </h3>

                                <p className="mt-1 text-sm text-slate-500">
                                    Track your examination progress and resume
                                    eligible attempts.
                                </p>
                            </div>

                            {!loadingAttempts && !attemptsError && (
                                <span className="rounded-full bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700">
                                    {attempts.length} Attempts
                                </span>
                            )}
                        </div>

                        {loadingAttempts ? (
                            <div
                                role="status"
                                className="flex items-center justify-center gap-3 p-10 text-sm text-slate-500"
                            >
                                <Loader2
                                    size={20}
                                    className="animate-spin"
                                />
                                Loading your examination attempts...
                            </div>
                        ) : attemptsError ? (
                            <div
                                role="alert"
                                className="m-6 flex items-start gap-3 rounded-xl bg-red-50 p-5 text-sm text-red-700"
                            >
                                <AlertCircle size={19} />
                                {attemptsError}
                            </div>
                        ) : attempts.length === 0 ? (
                            <div className="px-6 py-14 text-center">
                                <Clock3
                                    size={38}
                                    className="mx-auto text-slate-300"
                                />
                                <h4 className="mt-4 font-semibold text-slate-900">
                                    No examination attempts yet
                                </h4>
                                <p className="mt-2 text-sm text-slate-500">
                                    Your attempts will appear here when
                                    you start an examination.
                                </p>
                            </div>
                        ) : (
                            <div className="grid gap-5 p-6 lg:grid-cols-2">
                                {attempts.map((attempt) => {
                                    const status =
                                        attemptStatusStyles[attempt.status]

                                    const completed =
                                        attempt.status === 'SUBMITTED' ||
                                        attempt.status === 'EXPIRED'

                                    const progress =
                                        getProgressPercentage(attempt)

                                    return (
                                        <article
                                            key={attempt.attemptId}
                                            className="rounded-xl border border-slate-200 p-5"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-3">
                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                                                >
                                                    {status.label}
                                                </span>

                                                <span className="text-xs text-slate-500">
                                                    Attempt #{attempt.attemptId}
                                                </span>
                                            </div>

                                            <h4 className="mt-4 text-lg font-semibold text-slate-900">
                                                {attempt.examTitle}
                                            </h4>

                                            <p className="mt-1 text-sm text-slate-500">
                                                Exam #{attempt.examId}
                                                {' · '}
                                                {attempt.selectionMode}
                                            </p>

                                            <div className="mt-5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="text-sm font-medium text-slate-700">
                                                        Answers Saved
                                                    </p>

                                                    <p className="text-sm font-semibold text-slate-900">
                                                        {attempt.answersSaved} /{' '}
                                                        {attempt.questionsLoaded}
                                                    </p>
                                                </div>

                                                <div
                                                    role="progressbar"
                                                    aria-label="Saved answer progress"
                                                    aria-valuenow={progress}
                                                    aria-valuemin={0}
                                                    aria-valuemax={100}
                                                    className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100"
                                                >
                                                    <div
                                                        className="h-full rounded-full bg-blue-600 transition-all"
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
                                                        Started At
                                                    </p>

                                                    <p className="mt-1 text-sm font-medium text-slate-800">
                                                        {formatDateTime(attempt.startedAt)}
                                                    </p>
                                                </div>

                                                <div>
                                                    <p className="text-xs text-slate-500">
                                                        {completed
                                                            ? 'Submitted At'
                                                            : 'Deadline'}
                                                    </p>

                                                    <p className="mt-1 text-sm font-medium text-slate-800">
                                                        {formatDateTime(
                                                            completed
                                                                ? attempt.submittedAt
                                                                : attempt.deadlineAt,
                                                        )}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="mt-5">
                                                {attempt.resumable ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleResumeAttempt(
                                                                attempt.attemptId,
                                                            )
                                                        }
                                                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
                                                    >
                                                        <PlayCircle size={18} />
                                                        Resume Examination
                                                    </button>
                                                ) : completed ? (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            handleViewResult(
                                                                attempt.attemptId,
                                                            )
                                                        }
                                                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
                                                    >
                                                        <Eye size={18} />
                                                        View Result
                                                    </button>
                                                ) : (
                                                    <div className="rounded-xl bg-amber-50 px-5 py-3 text-center text-sm font-semibold text-amber-700">
                                                        Attempt No Longer Resumable
                                                    </div>
                                                )}
                                            </div>
                                        </article>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    {/* My Results */}
                    <section
                        id="my-results"
                        className="scroll-mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-6">
                            <div>
                                <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                                    <Trophy
                                        size={22}
                                        className="text-violet-600"
                                    />
                                    My Results
                                </h3>

                                <p className="mt-1 text-sm text-slate-500">
                                    Review your completed examination results.
                                </p>
                            </div>

                            {!loadingResults && !resultsError && (
                                <span className="rounded-full bg-violet-50 px-4 py-2 text-sm font-semibold text-violet-700">
                                    {completedAttempts} Completed
                                </span>
                            )}
                        </div>

                        {loadingResults ? (
                            <div className="flex items-center justify-center gap-3 p-10 text-sm text-slate-500">
                                <Loader2
                                    size={20}
                                    className="animate-spin"
                                />
                                Loading examination results...
                            </div>
                        ) : resultsError ? (
                            <div
                                role="alert"
                                className="m-6 rounded-xl bg-red-50 p-5 text-sm text-red-700"
                            >
                                {resultsError}
                            </div>
                        ) : results.length === 0 ? (
                            <div className="px-6 py-14 text-center">
                                <Award
                                    size={38}
                                    className="mx-auto text-slate-300"
                                />
                                <h4 className="mt-4 font-semibold text-slate-900">
                                    No completed examinations yet
                                </h4>
                                <p className="mt-2 text-sm text-slate-500">
                                    Completed examination scores appear here.
                                </p>
                            </div>
                        ) : (
                            <>
                                <div className="grid gap-4 p-6 sm:grid-cols-2">
                                    <div className="rounded-xl bg-violet-50 p-5">
                                        <p className="text-sm font-medium text-violet-700">
                                            Completed Attempts
                                        </p>
                                        <p className="mt-2 text-3xl font-bold text-violet-900">
                                            {completedAttempts}
                                        </p>
                                    </div>

                                    <div className="rounded-xl bg-blue-50 p-5">
                                        <p className="text-sm font-medium text-blue-700">
                                            Average Percentage
                                        </p>
                                        <p className="mt-2 text-3xl font-bold text-blue-900">
                                            {averagePercentage.toFixed(2)}%
                                        </p>
                                    </div>
                                </div>

                                <div className="grid gap-4 px-6 pb-6 lg:grid-cols-2">
                                    {results.map((result) => {
                                        const isExpired =
                                            result.status === 'EXPIRED'

                                        return (
                                            <article
                                                key={result.attemptId}
                                                className="rounded-xl border border-slate-200 p-5"
                                            >
                                                <div className="flex items-center justify-between gap-3">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${isExpired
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

                                                <h4 className="mt-4 text-lg font-semibold text-slate-900">
                                                    {result.examTitle}
                                                </h4>

                                                <p className="mt-1 text-xs text-slate-500">
                                                    Exam #{result.examId}
                                                </p>

                                                <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">
                                                    <div>
                                                        <p className="text-xs text-slate-500">
                                                            Final Score
                                                        </p>
                                                        <p className="mt-1 text-xl font-bold text-slate-900">
                                                            {result.score} / {result.totalMarks}
                                                        </p>
                                                    </div>

                                                    <div>
                                                        <p className="text-xs text-slate-500">
                                                            Percentage
                                                        </p>
                                                        <p className="mt-1 text-xl font-bold text-blue-700">
                                                            {result.percentage.toFixed(2)}%
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                                                    <CalendarDays size={16} />
                                                    {formatDateTime(
                                                        result.submittedAt ??
                                                        result.startedAt,
                                                    )}
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleViewResult(
                                                            result.attemptId,
                                                        )
                                                    }
                                                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-5 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100"
                                                >
                                                    <Eye size={18} />
                                                    View Result
                                                </button>
                                            </article>
                                        )
                                    })}
                                </div>
                            </>
                        )}
                    </section>

                    {/* Examination Center */}
                    <section>
                        <h3 className="mb-5 text-xl font-bold text-slate-900">
                            Examination Center
                        </h3>

                        <div className="grid gap-5 md:grid-cols-2">
                            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <div className="mb-4 inline-flex rounded-xl bg-blue-50 p-3 text-blue-600">
                                    <Clock3 size={24} />
                                </div>

                                <h4 className="text-lg font-semibold text-slate-900">
                                    Take Examination
                                </h4>

                                <p className="mt-2 text-sm leading-6 text-slate-500">
                                    Start a LIVE examination or resume an
                                    existing attempt before its deadline.
                                </p>

                                <a
                                    href="#my-examinations"
                                    className="mt-4 inline-flex text-sm font-semibold text-blue-600"
                                >
                                    View My Examinations
                                </a>
                            </article>

                            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <div className="mb-4 inline-flex rounded-xl bg-violet-50 p-3 text-violet-600">
                                    <Trophy size={24} />
                                </div>

                                <h4 className="text-lg font-semibold text-slate-900">
                                    My Results
                                </h4>

                                <p className="mt-2 text-sm leading-6 text-slate-500">
                                    Review your completed examinations,
                                    scores, and percentages.
                                </p>

                                <a
                                    href="#my-results"
                                    className="mt-4 inline-flex text-sm font-semibold text-blue-600"
                                >
                                    View My Results
                                </a>
                            </article>
                        </div>
                    </section>

                    <section className="flex items-start gap-4 rounded-2xl border border-blue-100 bg-blue-50 p-6">
                        <Award
                            size={23}
                            className="mt-1 shrink-0 text-blue-600"
                        />

                        <div>
                            <h3 className="font-semibold text-blue-900">
                                Your Examination Journey
                            </h3>

                            <p className="mt-2 text-sm leading-6 text-blue-800">
                                ExamSphere stores your attempts and
                                results securely. Resume eligible attempts
                                or revisit your completed results whenever
                                you sign in.
                            </p>
                        </div>
                    </section>
                </main>
            </div>
        </div>
    )
}

export default StudentDashboard
