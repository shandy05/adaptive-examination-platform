
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
    Activity,
    AlertCircle,
    Bell,
    BookOpen,
    CheckCircle2,
    Clock3,
    Menu,
    Radio,
    RefreshCw,
    Users,
    Wifi,
    WifiOff,
    X,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import teacherService from '../../services/teacherService'

import {
    connectToExamMonitoring,
    type ExamNotification,
    type ExamSubmissionNotification,
    type ExamProgressNotification,
} from '../../services/monitoringSocketService'

type ConnectionStatus =
    | 'idle'
    | 'connecting'
    | 'connected'
    | 'disconnected'
    | 'error'

interface TeacherExam {
    id: number
    title: string
    subject: string
    status: string
}

type MonitoringEvent =
    | {
        id: string
        type: 'EXAM_UPDATE'
        notification: ExamNotification
    }
    | {
        id: string
        type: 'SUBMISSION'
        notification: ExamSubmissionNotification
    }
    | {
        id: string
        type: 'PROGRESS'
        notification: ExamProgressNotification
    }

function formatDateTime(value: string): string {
    if (!value) {
        return 'Unknown time'
    }

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
        return value
    }

    return date.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    })
}

function formatPercentage(value: number): string {
    if (!Number.isFinite(value)) {
        return '0.00%'
    }

    return `${Math.max(0, Math.min(100, value)).toFixed(2)}%`
}

function TeacherMonitoring() {
    const navigate = useNavigate()
    const { user, logout } = useAuth()

    const [sidebarOpen, setSidebarOpen] = useState(false)

    const [exams, setExams] = useState<TeacherExam[]>([])

    const [selectedExamId, setSelectedExamId] = useState<
        number | null
    >(null)

    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')

    const [connectionStatus, setConnectionStatus] =
        useState<ConnectionStatus>('idle')

    const [connectionError, setConnectionError] = useState('')

    const [events, setEvents] = useState<MonitoringEvent[]>([])

    const [studentProgress, setStudentProgress] = useState<
        Record<number, ExamProgressNotification>
    >({})

    const [submittedAttemptIds, setSubmittedAttemptIds] =
        useState<number[]>([])

    const [callbackCount, setCallbackCount] = useState(0)

    const [lastReceivedAt, setLastReceivedAt] =
        useState<string | null>(null)

    const [connectionVersion, setConnectionVersion] =
        useState(0)

    const eventSequenceRef = useRef(0)

    // Handle logout triggered by the existing sidebar.
    useEffect(() => {
        const handleLogout = () => {
            logout()
            navigate('/login', { replace: true })
        }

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
    }, [logout, navigate])

    // Close the mobile sidebar with Escape.
    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setSidebarOpen(false)
            }
        }

        window.addEventListener('keydown', handleEscape)

        return () => {
            window.removeEventListener(
                'keydown',
                handleEscape,
            )
        }
    }, [])

    // Load teacher examinations.
    useEffect(() => {
        let active = true

        const loadExams = async () => {
            try {
                const response =
                    await teacherService.getMyExams()

                if (!active) {
                    return
                }

                setExams(response)

                // Prefer a LIVE examination when possible.
                const liveExam = response.find(
                    (exam) => exam.status === 'LIVE',
                )

                const initialExam =
                    liveExam ?? response[0]

                setConnectionStatus(
                    initialExam ? 'connecting' : 'idle',
                )
                setSelectedExamId(
                    initialExam?.id ?? null,
                )
            } catch {
                if (!active) {
                    return
                }

                setLoadError(
                    'Unable to load examinations. Check the backend connection.',
                )
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        void loadExams()

        return () => {
            active = false
        }
    }, [])

    // Assign unique IDs to monitoring events.
    const createEventId = (examId: number): string => {
        eventSequenceRef.current += 1

        return [
            examId,
            Date.now(),
            eventSequenceRef.current,
        ].join('-')
    }

    // Connect to WebSocket channels whenever the selected
    // examination or reconnection version changes.
    useEffect(() => {
        if (selectedExamId === null) return

        let active = true

        const token =
            localStorage.getItem('examsphere_token')

        if (!token) {
            void Promise.resolve().then(() => {
                if (!active) return

                setConnectionStatus('error')
                setConnectionError(
                    'Authentication token not found. Please sign in again.',
                )
            })

            return () => {
                active = false
            }
        }

        const markReceived = (
            eventType: string,
            examId: number,
            attemptId?: number,
        ) => {
            if (!active) {
                return
            }

            setCallbackCount(
                (previous) => previous + 1,
            )

            setLastReceivedAt(
                new Date().toISOString(),
            )

            if (import.meta.env.DEV) {
                console.info(
                    '[ExamSphere Monitoring] Callback received',
                    {
                        eventType,
                        examId,
                        attemptId,
                    },
                )
            }
        }

        const handleExamUpdate = (
            notification: ExamNotification,
        ) => {
            if (!active) {
                return
            }

            if (notification.examId !== selectedExamId) {
                return
            }

            markReceived(
                notification.eventType,
                notification.examId,
            )

            const newEvent: MonitoringEvent = {
                id: createEventId(selectedExamId),
                type: 'EXAM_UPDATE',
                notification,
            }

            setEvents((previous) =>
                [newEvent, ...previous].slice(0, 100),
            )
        }

        const handleSubmission = (
            notification: ExamSubmissionNotification,
        ) => {
            if (!active) {
                return
            }

            if (notification.examId !== selectedExamId) {
                return
            }

            markReceived(
                notification.eventType,
                notification.examId,
                notification.attemptId,
            )

            const newEvent: MonitoringEvent = {
                id: createEventId(selectedExamId),
                type: 'SUBMISSION',
                notification,
            }

            setEvents((previous) =>
                [newEvent, ...previous].slice(0, 100),
            )

            setSubmittedAttemptIds((previous) => {
                if (
                    previous.includes(
                        notification.attemptId,
                    )
                ) {
                    return previous
                }

                return [
                    ...previous,
                    notification.attemptId,
                ]
            })
        }

        const handleProgress = (
            notification: ExamProgressNotification,
        ) => {
            if (!active) {
                return
            }

            if (notification.examId !== selectedExamId) {
                return
            }

            markReceived(
                notification.eventType,
                notification.examId,
                notification.attemptId,
            )

            const newEvent: MonitoringEvent = {
                id: createEventId(selectedExamId),
                type: 'PROGRESS',
                notification,
            }

            // Add the notification to the activity feed.
            setEvents((previous) =>
                [newEvent, ...previous].slice(0, 100),
            )

            // Update the latest progress for the attempt.
            setStudentProgress((previous) => ({
                ...previous,
                [notification.attemptId]: notification,
            }))

            if (import.meta.env.DEV) {
                console.info(
                    '[ExamSphere Monitoring] Progress updated',
                    {
                        examId: notification.examId,
                        attemptId:
                            notification.attemptId,
                        answeredQuestions:
                            notification.answeredQuestions,
                        totalQuestions:
                            notification.totalQuestions,
                        completionPercentage:
                            notification.completionPercentage,
                    },
                )
            }
        }

        let disconnect: () => void

        try {
            disconnect = connectToExamMonitoring({
                examId: selectedExamId,
                token,

                onExamUpdate: handleExamUpdate,
                onSubmission: handleSubmission,
                onProgress: handleProgress,

                onConnectionChange: (connected) => {
                    if (!active) {
                        return
                    }

                    setConnectionStatus(
                        connected
                            ? 'connected'
                            : 'disconnected',
                    )

                    if (connected) {
                        setConnectionError('')

                        if (import.meta.env.DEV) {
                            console.info(
                                '[ExamSphere Monitoring] Connected',
                                {
                                    examId: selectedExamId,
                                },
                            )
                        }
                    }
                },

                onError: (message) => {
                    if (!active) {
                        return
                    }

                    setConnectionStatus('error')
                    setConnectionError(message)

                    console.error(
                        '[ExamSphere Monitoring]',
                        message,
                    )
                },
            })
        } catch (error) {
            const message =
                error instanceof Error
                    ? error.message
                    : 'Unable to start monitoring'

            void Promise.resolve().then(() => {
                if (!active) return

                setConnectionStatus('error')
                setConnectionError(message)
            })

            return () => {
                active = false
            }
        }

        // Stop the previous subscription when changing
        // examinations or unmounting this component.
        return () => {
            active = false
            disconnect()
        }
    }, [selectedExamId, connectionVersion])

    const handleExamChange = (examId: number | null) => {
        if (examId === selectedExamId) {
            return
        }

        setSelectedExamId(examId)

        setEvents([])
        setStudentProgress({})
        setSubmittedAttemptIds([])

        setCallbackCount(0)
        setLastReceivedAt(null)

        setConnectionError('')
        setConnectionStatus(
            examId === null ? 'idle' : 'connecting',
        )
    }

    const reconnect = () => {
        setConnectionError('')
        setConnectionStatus('connecting')

        setConnectionVersion(
            (previous) => previous + 1,
        )
    }

    const clearEvents = () => {
        setEvents([])
        setStudentProgress({})
        setSubmittedAttemptIds([])
        setCallbackCount(0)
        setLastReceivedAt(null)
    }

    const selectedExam = exams.find(
        (exam) => exam.id === selectedExamId,
    )

    const connected =
        connectionStatus === 'connected'

    const progressEventCount = useMemo(
        () =>
            events.filter(
                (event) => event.type === 'PROGRESS',
            ).length,
        [events],
    )

    const submissionEventCount = useMemo(
        () =>
            events.filter(
                (event) => event.type === 'SUBMISSION',
            ).length,
        [events],
    )

    const examUpdateCount = useMemo(
        () =>
            events.filter(
                (event) => event.type === 'EXAM_UPDATE',
            ).length,
        [events],
    )

    const progressList = useMemo(
        () =>
            Object.values(studentProgress).sort(
                (a, b) =>
                    b.timestamp.localeCompare(
                        a.timestamp,
                    ),
            ),
        [studentProgress],
    )

    return (
        <div className="flex min-h-screen bg-slate-50">
            {/* Desktop sidebar */}
            <div className="hidden lg:block">
                <TeacherSidebar />
            </div>

            {/* Mobile sidebar */}
            {sidebarOpen && (
                <div className="fixed inset-0 z-50 lg:hidden">
                    <button
                        type="button"
                        aria-label="Close navigation overlay"
                        onClick={() =>
                            setSidebarOpen(false)
                        }
                        className="absolute inset-0 bg-slate-950/40"
                    />

                    <div className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-xl">
                        <TeacherSidebar
                            onClose={() =>
                                setSidebarOpen(false)
                            }
                        />
                    </div>
                </div>
            )}

            <main className="min-w-0 flex-1">
                {/* Header */}
                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-8">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                            onClick={() =>
                                setSidebarOpen(true)
                            }
                            aria-label="Open navigation"
                        >
                            <Menu size={22} />
                        </button>

                        <div>
                            <h1 className="text-lg font-bold text-slate-900">
                                Live Monitoring
                            </h1>

                            <p className="text-xs text-slate-500">
                                Real-time examination activity
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <span className="hidden text-sm text-slate-500 sm:block">
                            {user?.fullName}
                        </span>

                        <Bell
                            size={20}
                            className="text-slate-500"
                        />
                    </div>
                </header>

                <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
                    {/* Page heading */}
                    <div>
                        <div className="flex items-center gap-3">
                            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                <Radio size={24} />
                            </div>

                            <div>
                                <h2 className="text-2xl font-bold text-slate-900">
                                    Examination Monitoring
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Track student answers,
                                    examination updates and
                                    submissions in real time.
                                </p>
                            </div>
                        </div>
                    </div>

                    {loadError && (
                        <div
                            role="alert"
                            className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                        >
                            <AlertCircle size={20} />
                            {loadError}
                        </div>
                    )}

                    {/* Exam selector */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                            <div className="w-full max-w-xl">
                                <label
                                    htmlFor="monitoring-exam"
                                    className="mb-2 block text-sm font-semibold text-slate-700"
                                >
                                    Select Examination
                                </label>

                                <select
                                    id="monitoring-exam"
                                    value={
                                        selectedExamId ?? ''
                                    }
                                    onChange={(event) => {
                                        const value =
                                            event.target.value

                                        handleExamChange(
                                            value
                                                ? Number(value)
                                                : null,
                                        )
                                    }}
                                    disabled={loading}
                                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                >
                                    {exams.length === 0 && (
                                        <option value="">
                                            {loading
                                                ? 'Loading examinations...'
                                                : 'No examinations available'}
                                        </option>
                                    )}

                                    {exams.map((exam) => (
                                        <option
                                            key={exam.id}
                                            value={exam.id}
                                        >
                                            {exam.title}
                                            {' — Exam #'}
                                            {exam.id}
                                            {' ('}
                                            {exam.status}
                                            {')'}
                                        </option>
                                    ))}
                                </select>

                                {selectedExam && (
                                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                        <BookOpen size={15} />

                                        <span>
                                            Exam #{selectedExam.id}
                                        </span>

                                        <span>·</span>

                                        <span>
                                            {selectedExam.subject}
                                        </span>

                                        <span>·</span>

                                        <span className="font-semibold">
                                            {selectedExam.status}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    type="button"
                                    onClick={reconnect}
                                    disabled={
                                        selectedExamId === null
                                    }
                                    className="inline-flex items-center gap-2 rounded-xl border border-blue-200 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                                >
                                    <RefreshCw size={17} />
                                    Reconnect
                                </button>

                                <button
                                    type="button"
                                    onClick={clearEvents}
                                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                                >
                                    <X size={17} />
                                    Clear Events
                                </button>
                            </div>
                        </div>
                    </section>

                    {/* Connection status */}
                    {selectedExam && (
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <div
                                        className={`rounded-xl p-3 ${connected
                                                ? 'bg-emerald-50 text-emerald-600'
                                                : 'bg-amber-50 text-amber-600'
                                            }`}
                                    >
                                        {connected ? (
                                            <Wifi size={22} />
                                        ) : (
                                            <WifiOff size={22} />
                                        )}
                                    </div>

                                    <div>
                                        <h3 className="font-semibold text-slate-900">
                                            WebSocket Connection
                                        </h3>

                                        <p className="mt-1 text-xs text-slate-500">
                                            {connected
                                                ? `Monitoring Exam #${selectedExam.id}`
                                                : connectionStatus ===
                                                    'connecting'
                                                    ? 'Connecting to monitoring server'
                                                    : connectionStatus ===
                                                        'disconnected'
                                                        ? 'Disconnected — retrying connection'
                                                        : connectionStatus ===
                                                            'error'
                                                            ? 'Connection error'
                                                            : 'Not connected'}
                                        </p>
                                    </div>
                                </div>

                                <span
                                    className={`rounded-full px-4 py-2 text-xs font-bold ${connected
                                            ? 'bg-emerald-50 text-emerald-700'
                                            : connectionStatus ===
                                                'error'
                                                ? 'bg-red-50 text-red-700'
                                                : 'bg-amber-50 text-amber-700'
                                        }`}
                                >
                                    {connectionStatus.toUpperCase()}
                                </span>
                            </div>

                            {connectionError && (
                                <div
                                    role="alert"
                                    className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                                >
                                    {connectionError}
                                </div>
                            )}
                        </section>
                    )}

                    {/* Metrics */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <Activity className="text-blue-600" />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {events.length}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Total Events
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <Users className="text-orange-600" />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {progressEventCount}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Progress Events
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <CheckCircle2 className="text-emerald-600" />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {submissionEventCount}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Submission Events
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5">
                            <Radio className="text-purple-600" />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {examUpdateCount}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Examination Updates
                            </p>
                        </div>
                    </div>

                    {/* Diagnostic information */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                        <h3 className="font-bold text-slate-900">
                            Monitoring Diagnostics
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                            Shows whether WebSocket notification
                            callbacks have reached this React page.
                        </p>

                        <div className="mt-4 grid gap-4 sm:grid-cols-3">
                            <div className="rounded-xl bg-slate-50 p-4">
                                <p className="text-xs text-slate-500">
                                    Selected Exam
                                </p>

                                <p className="mt-2 font-bold text-slate-900">
                                    {selectedExamId ?? 'None'}
                                </p>
                            </div>

                            <div className="rounded-xl bg-slate-50 p-4">
                                <p className="text-xs text-slate-500">
                                    Callback Messages
                                </p>

                                <p className="mt-2 font-bold text-slate-900">
                                    {callbackCount}
                                </p>
                            </div>

                            <div className="rounded-xl bg-slate-50 p-4">
                                <p className="text-xs text-slate-500">
                                    Last Callback
                                </p>

                                <p className="mt-2 text-sm font-semibold text-slate-900">
                                    {lastReceivedAt
                                        ? formatDateTime(
                                            lastReceivedAt,
                                        )
                                        : 'Not received yet'}
                                </p>
                            </div>
                        </div>

                        <p className="mt-4 text-xs text-slate-500">
                            This page tracks live notifications
                            received during the current monitoring
                            session. Reloading or changing exams
                            clears the displayed history.
                        </p>
                    </section>

                    {/* Student progress */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-6">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">
                                    Student Progress
                                </h3>

                                <p className="mt-1 text-xs text-slate-500">
                                    Latest answer progress per attempt
                                </p>
                            </div>

                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                                {progressList.length}
                                {' Tracked Attempts'}
                            </span>
                        </div>

                        {progressList.length === 0 ? (
                            <div className="px-6 py-12 text-center">
                                <Users
                                    size={32}
                                    className="mx-auto text-slate-300"
                                />

                                <h4 className="mt-4 font-semibold text-slate-800">
                                    No student progress received
                                </h4>

                                <p className="mt-2 text-sm text-slate-500">
                                    Student answer notifications
                                    will appear here.
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {progressList.map((progress) => {
                                    const submitted =
                                        submittedAttemptIds.includes(
                                            progress.attemptId,
                                        )

                                    const percentage = Math.max(
                                        0,
                                        Math.min(
                                            100,
                                            progress.completionPercentage,
                                        ),
                                    )

                                    return (
                                        <div
                                            key={progress.attemptId}
                                            className="p-5 sm:p-6"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <h4 className="font-semibold text-slate-900">
                                                        {progress.studentName}
                                                    </h4>

                                                    <p className="mt-1 text-xs text-slate-500">
                                                        Student #
                                                        {progress.studentId}
                                                        {' · Attempt #'}
                                                        {progress.attemptId}
                                                    </p>
                                                </div>

                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${submitted
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-blue-50 text-blue-700'
                                                        }`}
                                                >
                                                    {submitted
                                                        ? 'SUBMITTED'
                                                        : 'IN PROGRESS'}
                                                </span>
                                            </div>

                                            <div className="mt-5 flex items-center justify-between text-sm">
                                                <span className="text-slate-600">
                                                    {progress.answeredQuestions}
                                                    {' of '}
                                                    {progress.totalQuestions}
                                                    {' answered'}
                                                </span>

                                                <span className="font-bold text-slate-900">
                                                    {formatPercentage(
                                                        progress.completionPercentage,
                                                    )}
                                                </span>
                                            </div>

                                            <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                                                <div
                                                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                                                    style={{
                                                        width: `${percentage}%`,
                                                    }}
                                                />
                                            </div>

                                            <p className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                                                <Clock3 size={14} />
                                                Last updated:
                                                {' '}
                                                {formatDateTime(
                                                    progress.timestamp,
                                                )}
                                            </p>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    {/* Live activity feed */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="border-b border-slate-100 p-6">
                            <h3 className="text-lg font-bold text-slate-900">
                                Live Activity Feed
                            </h3>

                            <p className="mt-1 text-xs text-slate-500">
                                Live examination updates,
                                student progress, and submissions
                            </p>
                        </div>

                        {events.length === 0 ? (
                            <div className="px-6 py-14 text-center">
                                <Activity
                                    size={34}
                                    className="mx-auto text-slate-300"
                                />

                                <h4 className="mt-4 font-semibold text-slate-800">
                                    No live events received yet
                                </h4>

                                <p className="mt-2 text-sm text-slate-500">
                                    New notifications will appear
                                    here without refreshing.
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {events.map((event) => {
                                    const notification =
                                        event.notification

                                    const title =
                                        event.type === 'PROGRESS'
                                            ? 'Student Progress'
                                            : event.type === 'SUBMISSION'
                                                ? 'Student Submission'
                                                : 'Examination Update'

                                    const timestamp =
                                        event.type === 'SUBMISSION'
                                            ? event.notification.submittedAt
                                            : event.notification.timestamp

                                    return (
                                        <div
                                            key={event.id}
                                            className="flex items-start gap-4 p-5"
                                        >
                                            <div
                                                className={`rounded-xl p-3 ${event.type === 'PROGRESS'
                                                        ? 'bg-orange-50 text-orange-600'
                                                        : event.type === 'SUBMISSION'
                                                            ? 'bg-emerald-50 text-emerald-600'
                                                            : 'bg-blue-50 text-blue-600'
                                                    }`}
                                            >
                                                {event.type === 'SUBMISSION' ? (
                                                    <CheckCircle2 size={20} />
                                                ) : event.type === 'PROGRESS' ? (
                                                    <Users size={20} />
                                                ) : (
                                                    <Activity size={20} />
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <h4 className="font-semibold text-slate-900">
                                                        {title}
                                                    </h4>

                                                    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-600">
                                                        {notification.eventType}
                                                    </span>
                                                </div>

                                                <p className="mt-2 text-sm text-slate-600">
                                                    {notification.message}
                                                </p>

                                                {event.type === 'PROGRESS' && (
                                                    <p className="mt-2 text-xs text-slate-500">
                                                        {event.notification.studentName}
                                                        {' · Attempt #'}
                                                        {event.notification.attemptId}
                                                        {' · '}
                                                        {event.notification.answeredQuestions}
                                                        {' / '}
                                                        {event.notification.totalQuestions}
                                                        {' questions · '}
                                                        {formatPercentage(
                                                            event.notification.completionPercentage,
                                                        )}
                                                    </p>
                                                )}

                                                {event.type === 'SUBMISSION' && (
                                                    <p className="mt-2 text-xs text-slate-500">
                                                        {event.notification.studentName}
                                                        {' · Attempt #'}
                                                        {event.notification.attemptId}
                                                        {' · Score: '}
                                                        {event.notification.score}
                                                    </p>
                                                )}

                                                <p className="mt-3 flex items-center gap-2 text-xs text-slate-400">
                                                    <Clock3 size={13} />
                                                    {formatDateTime(
                                                        timestamp,
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </section>
                </div>
            </main>
        </div>
    )
}

export default TeacherMonitoring
