
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
    Activity,
    AlertCircle,
    Bell,
    BookOpen,
    CheckCircle2,
    ClipboardCheck,
    Menu,
    Radio,
    Users,
    Wifi,
    WifiOff,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'

import teacherService from '../../services/teacherService'
import authStorage from '../../utils/authStorage'

import {
    connectToExamMonitoring,
    type ExamNotification,
    type ExamSubmissionNotification,
    type ExamProgressNotification,
} from '../../services/monitoringSocketService'

type TeacherExam = Awaited<
    ReturnType<typeof teacherService.getMyExams>
>[number]

type ConnectionStatus =
    | 'idle'
    | 'connecting'
    | 'connected'
    | 'disconnected'
    | 'error'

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

    return date.toLocaleString()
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

    // Handle logout from TeacherSidebar.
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

    // Load the teacher's examinations.
    useEffect(() => {
        let active = true

        const loadExams = async () => {
            try {
                const data = await teacherService.getMyExams()

                if (!active) return

                setExams(data)
                setSelectedExamId(
                    data.length > 0 ? data[0].id : null,
                )

                setLoadError('')
            } catch {
                if (!active) return

                setLoadError(
                    'Unable to load examinations. Check your backend connection.',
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

    // Connect to all three examination WebSocket channels.
    useEffect(() => {
        if (selectedExamId === null) {
            return
        }

        const token = authStorage.getToken()

        if (!token) {
            setConnectionStatus('error')
            setConnectionError(
                'Authentication token not found. Please sign in again.',
            )
            return
        }

        let active = true
        let eventSequence = 0

        setConnectionStatus('connecting')
        setConnectionError('')

        const addEvent = (
            event:
                | Omit<Extract<
                    MonitoringEvent,
                    { type: 'EXAM_UPDATE' }
                >, 'id'>
                | Omit<Extract<
                    MonitoringEvent,
                    { type: 'SUBMISSION' }
                >, 'id'>
                | Omit<Extract<
                    MonitoringEvent,
                    { type: 'PROGRESS' }
                >, 'id'>,
        ) => {
            if (!active) return

            eventSequence += 1

            const newEvent: MonitoringEvent = {
                ...event,
                id: `${selectedExamId}-${Date.now()}-${eventSequence}`,
            }

            setEvents((previous) =>
                [newEvent, ...previous].slice(0, 100),
            )
        }

        const handleExamUpdate = (
            notification: ExamNotification,
        ) => {
            if (!active) return

            addEvent({
                type: 'EXAM_UPDATE',
                notification,
            })
        }

        const handleSubmission = (
            notification: ExamSubmissionNotification,
        ) => {
            if (!active) return

            addEvent({
                type: 'SUBMISSION',
                notification,
            })

            setSubmittedAttemptIds((previous) => {
                if (previous.includes(notification.attemptId)) {
                    return previous
                }

                return [...previous, notification.attemptId]
            })
        }

        const handleProgress = (
            notification: ExamProgressNotification,
        ) => {
            if (!active) return

            addEvent({
                type: 'PROGRESS',
                notification,
            })

            // Store the latest progress for each attempt.
            setStudentProgress((previous) => ({
                ...previous,
                [notification.attemptId]: notification,
            }))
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
                    if (!active) return

                    setConnectionStatus(
                        connected ? 'connected' : 'disconnected',
                    )

                    if (connected) {
                        setConnectionError('')
                    }
                },

                onError: (message) => {
                    if (!active) return

                    setConnectionError(message)
                    setConnectionStatus('error')
                },
            })
        } catch (error) {
            setConnectionStatus('error')
            setConnectionError(
                error instanceof Error
                    ? error.message
                    : 'Unable to start examination monitoring',
            )

            return () => {
                active = false
            }
        }

        return () => {
            active = false
            disconnect()
        }
    }, [selectedExamId])

    const handleExamChange = (examId: number | null) => {
        setEvents([])
        setStudentProgress({})
        setSubmittedAttemptIds([])
        setConnectionError('')
        setConnectionStatus('idle')
        setSelectedExamId(examId)
    }

    const selectedExam = exams.find(
        (exam) => exam.id === selectedExamId,
    )

    const connected = connectionStatus === 'connected'

    const submissionCount = events.filter(
        (event) => event.type === 'SUBMISSION',
    ).length

    const examUpdateCount = events.filter(
        (event) => event.type === 'EXAM_UPDATE',
    ).length

    const progressEventCount = events.filter(
        (event) => event.type === 'PROGRESS',
    ).length

    const progressList = Object.values(
        studentProgress,
    ).sort((a, b) => {
        return b.timestamp.localeCompare(a.timestamp)
    })

    return (
        <div className="flex min-h-screen bg-slate-50">
            {/* Desktop sidebar */}
            <div className="sticky top-0 hidden h-screen lg:block">
                <TeacherSidebar />
            </div>

            {/* Mobile sidebar */}
            {sidebarOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <button
                        type="button"
                        aria-label="Close sidebar"
                        onClick={() => setSidebarOpen(false)}
                        className="absolute inset-0 bg-slate-900/50"
                    />

                    <div className="relative h-full">
                        <TeacherSidebar
                            onClose={() => setSidebarOpen(false)}
                        />
                    </div>
                </div>
            )}

            <div className="min-w-0 flex-1">
                {/* Header */}
                <header className="flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 lg:px-8">
                    <div className="flex items-center gap-4">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                            aria-label="Open sidebar"
                        >
                            <Menu size={22} />
                        </button>

                        <div>
                            <h1 className="text-lg font-bold text-slate-900 lg:text-xl">
                                Live Examination Monitoring
                            </h1>

                            <p className="text-xs text-slate-500 lg:text-sm">
                                Monitor live examinations and student progress
                            </p>
                        </div>
                    </div>

                    <div className="hidden text-right sm:block">
                        <p className="text-sm font-semibold text-slate-900">
                            {user?.fullName}
                        </p>

                        <p className="text-xs text-slate-500">
                            Teacher
                        </p>
                    </div>
                </header>

                <main className="mx-auto max-w-7xl space-y-7 p-5 lg:p-8">
                    {/* Heading */}
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-bold text-slate-900">
                                Monitoring Overview
                            </h2>

                            <p className="mt-1 text-sm text-slate-500">
                                Track examination activity as it happens.
                            </p>
                        </div>

                        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2">
                            <Radio
                                size={17}
                                className={
                                    connected
                                        ? 'text-emerald-600'
                                        : 'text-slate-400'
                                }
                            />

                            <span className="text-sm font-medium text-slate-700">
                                Real-Time Monitoring
                            </span>
                        </div>
                    </div>

                    {/* Exam selector */}
                    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                        <div className="mb-5 flex items-center gap-3">
                            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                <BookOpen size={22} />
                            </div>

                            <div>
                                <h3 className="font-semibold text-slate-900">
                                    Select Examination
                                </h3>

                                <p className="text-sm text-slate-500">
                                    Choose an examination to monitor.
                                </p>
                            </div>
                        </div>

                        {loading ? (
                            <p className="text-sm text-slate-500">
                                Loading examinations...
                            </p>
                        ) : loadError ? (
                            <div className="flex items-center gap-2 text-sm text-red-600">
                                <AlertCircle size={17} />
                                {loadError}
                            </div>
                        ) : exams.length === 0 ? (
                            <p className="text-sm text-slate-500">
                                No examinations found. Create an examination first.
                            </p>
                        ) : (
                            <select
                                value={selectedExamId ?? ''}
                                onChange={(event) => {
                                    const value = Number(event.target.value)

                                    handleExamChange(
                                        Number.isInteger(value) && value > 0
                                            ? value
                                            : null,
                                    )
                                }}
                                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            >
                                {exams.map((exam) => (
                                    <option
                                        key={exam.id}
                                        value={exam.id}
                                    >
                                        {exam.title} — Exam #{exam.id}
                                    </option>
                                ))}
                            </select>
                        )}
                    </section>

                    {/* WebSocket connection */}
                    {selectedExam && (
                        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <div className="flex items-center gap-4">
                                <div
                                    className={`rounded-xl p-3 ${connected
                                            ? 'bg-emerald-50 text-emerald-600'
                                            : 'bg-slate-100 text-slate-500'
                                        }`}
                                >
                                    {connected ? (
                                        <Wifi size={22} />
                                    ) : (
                                        <WifiOff size={22} />
                                    )}
                                </div>

                                <div>
                                    <p className="font-semibold text-slate-900">
                                        WebSocket Connection
                                    </p>

                                    <p className="text-sm text-slate-500">
                                        {connectionStatus === 'connecting' &&
                                            'Connecting to examination...'}

                                        {connectionStatus === 'connected' &&
                                            'Connected to the monitoring server'}

                                        {connectionStatus === 'disconnected' &&
                                            'Disconnected — attempting to reconnect'}

                                        {connectionStatus === 'error' &&
                                            'Connection or subscription error'}

                                        {connectionStatus === 'idle' &&
                                            'Waiting to connect'}
                                    </p>
                                </div>
                            </div>

                            <span
                                className={`rounded-full px-3 py-1 text-xs font-semibold ${connected
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : connectionStatus === 'error'
                                            ? 'bg-red-100 text-red-700'
                                            : 'bg-amber-100 text-amber-700'
                                    }`}
                            >
                                {connectionStatus.toUpperCase()}
                            </span>
                        </section>
                    )}

                    {connectionError && (
                        <div
                            role="alert"
                            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                        >
                            <AlertCircle
                                size={19}
                                className="mt-0.5 shrink-0"
                            />

                            {connectionError}
                        </div>
                    )}

                    {/* Statistics */}
                    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <Activity
                                size={23}
                                className="text-blue-600"
                            />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {events.length}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Recent events received
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <ClipboardCheck
                                size={23}
                                className="text-emerald-600"
                            />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {submissionCount}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Submission events
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <Bell
                                size={23}
                                className="text-violet-600"
                            />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {examUpdateCount}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Examination updates
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                            <Users
                                size={23}
                                className="text-orange-600"
                            />

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {progressEventCount}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                Progress events
                            </p>
                        </div>
                    </div>

                    {/* Student Progress */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-6">
                            <div>
                                <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                                    <Users
                                        size={20}
                                        className="text-blue-600"
                                    />

                                    Student Progress
                                </h3>

                                <p className="mt-1 text-sm text-slate-500">
                                    Latest answer progress received for each attempt
                                </p>
                            </div>

                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                                {progressList.length} Tracked Attempts
                            </span>
                        </div>

                        {progressList.length === 0 ? (
                            <div className="px-6 py-12 text-center">
                                <Users
                                    size={34}
                                    className="mx-auto text-slate-300"
                                />

                                <h4 className="mt-4 font-semibold text-slate-900">
                                    No student progress received yet
                                </h4>

                                <p className="mt-2 text-sm text-slate-500">
                                    Student progress will appear when an
                                    answer is saved during a live examination.
                                </p>
                            </div>
                        ) : (
                            <div className="grid gap-5 p-6 lg:grid-cols-2">
                                {progressList.map((progress) => {
                                    const isSubmitted =
                                        submittedAttemptIds.includes(
                                            progress.attemptId,
                                        )

                                    const percentage = Math.max(
                                        0,
                                        Math.min(
                                            100,
                                            Number.isFinite(
                                                progress.completionPercentage,
                                            )
                                                ? progress.completionPercentage
                                                : 0,
                                        ),
                                    )

                                    return (
                                        <div
                                            key={progress.attemptId}
                                            className="rounded-xl border border-slate-200 p-5"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-3">
                                                <div>
                                                    <h4 className="font-semibold text-slate-900">
                                                        {progress.studentName}
                                                    </h4>

                                                    <p className="mt-1 text-xs text-slate-500">
                                                        Student #{progress.studentId}
                                                        {' · '}
                                                        Attempt #{progress.attemptId}
                                                    </p>
                                                </div>

                                                <span
                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${isSubmitted
                                                            ? 'bg-emerald-100 text-emerald-700'
                                                            : 'bg-blue-100 text-blue-700'
                                                        }`}
                                                >
                                                    {isSubmitted
                                                        ? 'Submitted'
                                                        : 'In Progress'}
                                                </span>
                                            </div>

                                            <div className="mt-5 flex items-center justify-between">
                                                <span className="text-sm font-medium text-slate-700">
                                                    Questions Answered
                                                </span>

                                                <span className="text-sm font-semibold text-slate-900">
                                                    {progress.answeredQuestions}
                                                    {' / '}
                                                    {progress.totalQuestions}
                                                </span>
                                            </div>

                                            <div
                                                className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"
                                                role="progressbar"
                                                aria-label={`${progress.studentName} answer progress`}
                                                aria-valuemin={0}
                                                aria-valuemax={100}
                                                aria-valuenow={percentage}
                                            >
                                                <div
                                                    className="h-full rounded-full bg-blue-600 transition-all duration-500"
                                                    style={{
                                                        width: `${percentage}%`,
                                                    }}
                                                />
                                            </div>

                                            <div className="mt-3 flex items-center justify-between gap-2">
                                                <p className="text-sm font-semibold text-blue-700">
                                                    {percentage.toFixed(1)}% Complete
                                                </p>

                                                <p className="text-xs text-slate-400">
                                                    Last update:
                                                    {' '}
                                                    {formatDateTime(
                                                        progress.timestamp,
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    {/* Live Activity Feed */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-6">
                            <div>
                                <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                                    <Activity
                                        size={20}
                                        className="text-blue-600"
                                    />

                                    Live Activity Feed
                                </h3>

                                <p className="mt-1 text-sm text-slate-500">
                                    Examination, submission, and answer progress events
                                </p>
                            </div>

                            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                                {events.length} Events
                            </span>
                        </div>

                        {events.length === 0 ? (
                            <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                                <div className="rounded-full bg-blue-50 p-5 text-blue-500">
                                    <Radio size={30} />
                                </div>

                                <h4 className="mt-5 font-semibold text-slate-900">
                                    No live events received yet
                                </h4>

                                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                                    New examination updates, student answers,
                                    and submissions will appear here.
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {events.map((event) => {
                                    const notification =
                                        event.notification

                                    const timestamp =
                                        event.type === 'SUBMISSION'
                                            ? event.notification.submittedAt
                                            : event.notification.timestamp

                                    const title =
                                        event.type === 'SUBMISSION'
                                            ? 'Student Submission'
                                            : event.type === 'PROGRESS'
                                                ? 'Student Progress'
                                                : 'Examination Update'

                                    return (
                                        <div
                                            key={event.id}
                                            className="flex items-start gap-4 p-5 transition hover:bg-slate-50"
                                        >
                                            <div
                                                className={`rounded-xl p-3 ${event.type === 'SUBMISSION'
                                                        ? 'bg-emerald-50 text-emerald-600'
                                                        : event.type === 'PROGRESS'
                                                            ? 'bg-orange-50 text-orange-600'
                                                            : 'bg-blue-50 text-blue-600'
                                                    }`}
                                            >
                                                {event.type === 'SUBMISSION' ? (
                                                    <CheckCircle2 size={21} />
                                                ) : event.type === 'PROGRESS' ? (
                                                    <Users size={21} />
                                                ) : (
                                                    <Activity size={21} />
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="font-semibold text-slate-900">
                                                        {title}
                                                    </p>

                                                    <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                                                        {notification.eventType}
                                                    </span>
                                                </div>

                                                <p className="mt-2 text-sm text-slate-600">
                                                    {notification.message}
                                                </p>

                                                {event.type === 'PROGRESS' && (
                                                    <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                                                        <span>
                                                            {event.notification.studentName}
                                                        </span>

                                                        <span>
                                                            Attempt #{event.notification.attemptId}
                                                        </span>

                                                        <span>
                                                            {event.notification.answeredQuestions}
                                                            {' / '}
                                                            {event.notification.totalQuestions}
                                                            {' questions'}
                                                        </span>

                                                        <span className="font-semibold text-blue-700">
                                                            {event.notification.completionPercentage.toFixed(
                                                                1,
                                                            )}
                                                            %
                                                        </span>
                                                    </div>
                                                )}

                                                {event.type === 'SUBMISSION' && (
                                                    <div className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
                                                        <span>
                                                            {event.notification.studentName}
                                                        </span>

                                                        <span>
                                                            Attempt #{event.notification.attemptId}
                                                        </span>

                                                        <span>
                                                            Score: {event.notification.score}
                                                        </span>
                                                    </div>
                                                )}

                                                <p className="mt-3 text-xs text-slate-400">
                                                    {formatDateTime(timestamp)}
                                                </p>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </section>

                    {/* Information */}
                    <div className="rounded-xl border border-blue-100 bg-blue-50 p-5">
                        <div className="flex items-start gap-3">
                            <Bell
                                size={20}
                                className="mt-0.5 shrink-0 text-blue-600"
                            />

                            <div>
                                <h4 className="font-semibold text-blue-900">
                                    About Live Monitoring
                                </h4>

                                <p className="mt-2 text-sm leading-6 text-blue-800">
                                    Student progress is updated when a saved
                                    answer generates an ANSWER_SAVED event.
                                    Progress indicates questions answered,
                                    not the number answered correctly.
                                </p>

                                <p className="mt-2 text-sm leading-6 text-blue-800">
                                    This dashboard tracks events received
                                    during the current monitoring session.
                                    It does not retrieve historical progress
                                    or submission events.
                                </p>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    )
}

export default TeacherMonitoring
