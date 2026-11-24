
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
    Bell,
    BookOpen,
    CalendarDays,
    CheckCircle2,
    Menu,
    RefreshCw,
    Search,
    UserPlus,
    Users,
    X,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import teacherService from '../../services/teacherService'
import studentService from '../../services/studentService'
import assignmentService from '../../services/assignmentService'

import type { ExamResponse } from '../../types/exam'
import type {
    StudentSummaryResponse,
} from '../../services/studentService'
import type {
    ExamAssignmentResponse,
} from '../../services/assignmentService'

function getErrorMessage(
    error: unknown,
    fallback: string,
): string {
    if (!axios.isAxiosError(error)) {
        return fallback
    }

    if (!error.response) {
        return 'Cannot connect to the server. Check that the backend is running.'
    }

    const data: unknown = error.response.data

    if (typeof data === 'object' && data !== null) {
        const details = data as Record<string, unknown>

        for (const key of ['detail', 'message', 'error']) {
            const value = details[key]

            if (typeof value === 'string' && value.trim()) {
                return value
            }
        }
    }

    return fallback
}

function formatDate(value: string | null): string {
    if (!value) {
        return 'Not available'
    }

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
        return '—'
    }

    return date.toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    })
}

function TeacherAssignments() {
    const { user, logout } = useAuth()

    const [exams, setExams] = useState<ExamResponse[]>([])
    const [students, setStudents] = useState<
        StudentSummaryResponse[]
    >([])

    const [selectedExamId, setSelectedExamId] =
        useState<number | null>(null)

    const [assignments, setAssignments] = useState<
        ExamAssignmentResponse[]
    >([])

    const [initialLoading, setInitialLoading] = useState(true)
    const [assignmentsLoading, setAssignmentsLoading] =
        useState(false)

    const [initialError, setInitialError] = useState('')
    const [assignmentsError, setAssignmentsError] = useState('')
    const [actionError, setActionError] = useState('')
    const [successMessage, setSuccessMessage] = useState('')

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

    const [studentSearch, setStudentSearch] = useState('')
    const [selectedStudentId, setSelectedStudentId] =
        useState('')

    const [submitting, setSubmitting] = useState(false)
    const [revoking, setRevoking] = useState(false)

    const [assignmentToRevoke, setAssignmentToRevoke] =
        useState<ExamAssignmentResponse | null>(null)

    const [refreshKey, setRefreshKey] = useState(0)

    useEffect(() => {
        let cancelled = false

        const loadInitialData = async () => {
            try {
                setInitialLoading(true)
                setInitialError('')

                const [examData, studentData] = await Promise.all([
                    teacherService.getMyExams(),
                    studentService.getEnabledStudents(),
                ])

                if (cancelled) {
                    return
                }

                const availableExams = examData.filter(
                    (exam) => exam.status !== 'DRAFT',
                )

                setExams(availableExams)
                setStudents(studentData)

                setSelectedExamId((previous) => {
                    if (
                        previous !== null &&
                        availableExams.some(
                            (exam) => exam.id === previous,
                        )
                    ) {
                        return previous
                    }

                    const scheduledExam = availableExams.find(
                        (exam) => exam.status === 'SCHEDULED',
                    )

                    return (
                        scheduledExam?.id ??
                        availableExams[0]?.id ??
                        null
                    )
                })
            } catch (error: unknown) {
                if (!cancelled) {
                    setInitialError(
                        getErrorMessage(
                            error,
                            'Unable to load examinations and students.',
                        ),
                    )
                }
            } finally {
                if (!cancelled) {
                    setInitialLoading(false)
                }
            }
        }

        void loadInitialData()

        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        if (selectedExamId === null) {
            setAssignments([])
            setAssignmentsError('')
            return
        }

        let cancelled = false

        const loadAssignments = async () => {
            try {
                setAssignmentsLoading(true)
                setAssignmentsError('')

                const data =
                    await assignmentService.getExamAssignments(
                        selectedExamId,
                    )

                if (!cancelled) {
                    setAssignments(data)
                }
            } catch (error: unknown) {
                if (!cancelled) {
                    setAssignments([])
                    setAssignmentsError(
                        getErrorMessage(
                            error,
                            'Unable to load examination assignments.',
                        ),
                    )
                }
            } finally {
                if (!cancelled) {
                    setAssignmentsLoading(false)
                }
            }
        }

        void loadAssignments()

        return () => {
            cancelled = true
        }
    }, [selectedExamId, refreshKey])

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

                if (!revoking) {
                    setAssignmentToRevoke(null)
                }
            }
        }

        window.addEventListener('keydown', handleEscape)

        return () => {
            window.removeEventListener(
                'keydown',
                handleEscape,
            )
        }
    }, [revoking])

    const selectedExam = useMemo(
        () =>
            exams.find(
                (exam) => exam.id === selectedExamId,
            ) ?? null,
        [exams, selectedExamId],
    )

    const canManageAssignments =
        selectedExam?.status === 'SCHEDULED'

    const eligibleStudents = useMemo(() => {
        const query = studentSearch.trim().toLowerCase()

        const previouslyAssignedIds = new Set(
            assignments.map(
                (assignment) => assignment.studentId,
            ),
        )

        return students.filter((student) => {
            const matchesSearch =
                student.fullName.toLowerCase().includes(query) ||
                student.email.toLowerCase().includes(query)

            return (
                matchesSearch &&
                !previouslyAssignedIds.has(student.id)
            )
        })
    }, [students, assignments, studentSearch])

    const activeAssignments = assignments.filter(
        (assignment) => assignment.active,
    )

    const revokedAssignments = assignments.filter(
        (assignment) => !assignment.active,
    )

    const handleExamChange = (examId: number) => {
        setSelectedExamId(examId)
        setStudentSearch('')
        setSelectedStudentId('')
        setActionError('')
        setSuccessMessage('')
        setAssignmentToRevoke(null)
    }

    const handleAssignStudent = async () => {
        if (
            selectedExamId === null ||
            !canManageAssignments ||
            submitting ||
            assignmentsLoading ||
            assignmentsError
        ) {
            return
        }

        const studentId = Number(selectedStudentId)

        if (
            !Number.isInteger(studentId) ||
            studentId <= 0 ||
            !eligibleStudents.some(
                (student) => student.id === studentId,
            )
        ) {
            setActionError(
                'Please select an eligible student.',
            )
            return
        }

        try {
            setSubmitting(true)
            setActionError('')
            setSuccessMessage('')

            const created =
                await assignmentService.assignStudent(
                    selectedExamId,
                    studentId,
                )

            setAssignments((previous) => [
                ...previous,
                created,
            ])

            setSelectedStudentId('')
            setStudentSearch('')

            setSuccessMessage(
                `${created.studentName} was assigned to "${created.examTitle}" successfully.`,
            )
        } catch (error: unknown) {
            setActionError(
                getErrorMessage(
                    error,
                    'Unable to assign this student.',
                ),
            )
        } finally {
            setSubmitting(false)
        }
    }

    const handleRevokeAssignment = async () => {
        if (
            !assignmentToRevoke ||
            !canManageAssignments ||
            revoking
        ) {
            return
        }

        try {
            setRevoking(true)
            setActionError('')
            setSuccessMessage('')

            const updated =
                await assignmentService.revokeAssignment(
                    assignmentToRevoke.examId,
                    assignmentToRevoke.assignmentId,
                )

            setAssignments((previous) =>
                previous.map((assignment) =>
                    assignment.assignmentId ===
                        updated.assignmentId
                        ? updated
                        : assignment,
                ),
            )

            setAssignmentToRevoke(null)

            setSuccessMessage(
                `Assignment for ${updated.studentName} was revoked successfully.`,
            )
        } catch (error: unknown) {
            setActionError(
                getErrorMessage(
                    error,
                    'Unable to revoke this assignment.',
                ),
            )
        } finally {
            setRevoking(false)
        }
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
                        onClick={() =>
                            setMobileMenuOpen(false)
                        }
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
                                Student Assignments
                            </h2>

                            <p className="text-xs text-slate-500">
                                Manage examination access for students
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            type="button"
                            aria-label="Notifications"
                            className="rounded-xl p-2 text-slate-500 hover:bg-slate-100"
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
                                Assignment Management
                            </h1>

                            <p className="mt-2 text-sm text-slate-500">
                                Assign scheduled examinations and track student access.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() =>
                                setRefreshKey(
                                    (previous) => previous + 1,
                                )
                            }
                            disabled={
                                initialLoading ||
                                assignmentsLoading ||
                                submitting ||
                                revoking ||
                                selectedExamId === null
                            }
                            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                            <RefreshCw size={16} />
                            Refresh Assignments
                        </button>
                    </div>

                    {initialError && (
                        <div
                            role="alert"
                            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                        >
                            {initialError}
                        </div>
                    )}

                    {successMessage && (
                        <div
                            role="status"
                            className="mb-6 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
                        >
                            <CheckCircle2
                                size={19}
                                className="shrink-0"
                            />
                            {successMessage}
                        </div>
                    )}

                    {actionError && (
                        <div
                            role="alert"
                            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                        >
                            {actionError}
                        </div>
                    )}

                    {initialLoading ? (
                        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
                            Loading examinations and students...
                        </div>
                    ) : exams.length === 0 ? (
                        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                            <BookOpen
                                size={40}
                                className="mx-auto text-slate-300"
                            />

                            <h2 className="mt-4 font-semibold text-slate-800">
                                No examinations available
                            </h2>

                            <p className="mt-2 text-sm text-slate-500">
                                Schedule an examination before assigning students.
                            </p>
                        </div>
                    ) : (
                        <>
                            <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                                <div className="mb-4 flex items-center gap-3">
                                    <CalendarDays
                                        size={21}
                                        className="text-blue-600"
                                    />

                                    <h2 className="font-bold text-slate-900">
                                        Select Examination
                                    </h2>
                                </div>

                                <label
                                    htmlFor="assignment-exam"
                                    className="mb-2 block text-sm font-medium text-slate-700"
                                >
                                    Examination
                                </label>

                                <select
                                    id="assignment-exam"
                                    value={
                                        selectedExamId === null
                                            ? ''
                                            : String(selectedExamId)
                                    }
                                    onChange={(event) =>
                                        handleExamChange(
                                            Number(
                                                event.target.value,
                                            ),
                                        )
                                    }
                                    disabled={
                                        submitting || revoking
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                >
                                    {exams.map((exam) => (
                                        <option
                                            key={exam.id}
                                            value={exam.id}
                                        >
                                            {exam.title} — {exam.status}
                                        </option>
                                    ))}
                                </select>

                                {selectedExam && (
                                    <div className="mt-5 grid gap-4 sm:grid-cols-3">
                                        <div className="rounded-xl bg-slate-50 p-4">
                                            <p className="text-xs text-slate-500">
                                                Subject
                                            </p>

                                            <p className="mt-2 text-sm font-semibold text-slate-800">
                                                {selectedExam.subject}
                                            </p>
                                        </div>

                                        <div className="rounded-xl bg-slate-50 p-4">
                                            <p className="text-xs text-slate-500">
                                                Status
                                            </p>

                                            <p className="mt-2 text-sm font-semibold text-slate-800">
                                                {selectedExam.status}
                                            </p>
                                        </div>

                                        <div className="rounded-xl bg-slate-50 p-4">
                                            <p className="text-xs text-slate-500">
                                                Start Time
                                            </p>

                                            <p className="mt-2 text-sm font-semibold text-slate-800">
                                                {formatDate(
                                                    selectedExam.startTime,
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </section>

                            <div className="mb-6 grid gap-4 sm:grid-cols-3">
                                <article className="rounded-2xl border border-slate-200 bg-white p-5">
                                    <div className="flex items-center justify-between">
                                        <p className="text-sm font-medium text-slate-500">
                                            Total Assignments
                                        </p>

                                        <Users
                                            size={21}
                                            className="text-blue-600"
                                        />
                                    </div>

                                    <p className="mt-4 text-3xl font-bold text-slate-900">
                                        {assignmentsLoading
                                            ? '—'
                                            : assignments.length}
                                    </p>
                                </article>

                                <article className="rounded-2xl border border-slate-200 bg-white p-5">
                                    <p className="text-sm font-medium text-slate-500">
                                        Active Assignments
                                    </p>

                                    <p className="mt-4 text-3xl font-bold text-emerald-600">
                                        {assignmentsLoading
                                            ? '—'
                                            : activeAssignments.length}
                                    </p>
                                </article>

                                <article className="rounded-2xl border border-slate-200 bg-white p-5">
                                    <p className="text-sm font-medium text-slate-500">
                                        Revoked Assignments
                                    </p>

                                    <p className="mt-4 text-3xl font-bold text-slate-700">
                                        {assignmentsLoading
                                            ? '—'
                                            : revokedAssignments.length}
                                    </p>
                                </article>
                            </div>

                            <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                                <div className="mb-5 flex items-center gap-3">
                                    <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                        <UserPlus size={21} />
                                    </div>

                                    <div>
                                        <h2 className="font-bold text-slate-900">
                                            Assign Student
                                        </h2>

                                        <p className="mt-1 text-xs text-slate-500">
                                            Give a student access to the selected examination
                                        </p>
                                    </div>
                                </div>

                                {!canManageAssignments ? (
                                    <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                                        New assignments are only allowed
                                        when an examination is SCHEDULED.
                                        You can still view existing assignments.
                                    </p>
                                ) : assignmentsError ? (
                                    <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                                        Resolve the assignment loading error
                                        before adding students.
                                    </p>
                                ) : (
                                    <div className="space-y-4">
                                        <div>
                                            <label
                                                htmlFor="student-search"
                                                className="mb-2 block text-sm font-medium text-slate-700"
                                            >
                                                Search Students
                                            </label>

                                            <div className="relative">
                                                <Search
                                                    size={17}
                                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                                />

                                                <input
                                                    id="student-search"
                                                    type="text"
                                                    value={studentSearch}
                                                    onChange={(event) => {
                                                        setStudentSearch(
                                                            event.target.value,
                                                        )
                                                        setSelectedStudentId('')
                                                    }}
                                                    placeholder="Search by name or email..."
                                                    disabled={
                                                        submitting ||
                                                        assignmentsLoading
                                                    }
                                                    className="w-full rounded-xl border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="assignment-student"
                                                className="mb-2 block text-sm font-medium text-slate-700"
                                            >
                                                Select Student
                                            </label>

                                            <select
                                                id="assignment-student"
                                                value={selectedStudentId}
                                                onChange={(event) =>
                                                    setSelectedStudentId(
                                                        event.target.value,
                                                    )
                                                }
                                                disabled={
                                                    submitting ||
                                                    assignmentsLoading ||
                                                    eligibleStudents.length === 0
                                                }
                                                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-50"
                                            >
                                                <option value="">
                                                    Choose an eligible student
                                                </option>

                                                {eligibleStudents.map(
                                                    (student) => (
                                                        <option
                                                            key={student.id}
                                                            value={student.id}
                                                        >
                                                            {student.fullName} — {student.email}
                                                        </option>
                                                    ),
                                                )}
                                            </select>

                                            <p className="mt-2 text-xs text-slate-500">
                                                {eligibleStudents.length} eligible
                                                student(s) available.
                                                Previously assigned students
                                                are excluded.
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                void handleAssignStudent()
                                            }
                                            disabled={
                                                submitting ||
                                                assignmentsLoading ||
                                                !selectedStudentId
                                            }
                                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {submitting ? (
                                                <>
                                                    <RefreshCw
                                                        size={17}
                                                        className="animate-spin"
                                                    />
                                                    Assigning...
                                                </>
                                            ) : (
                                                <>
                                                    <UserPlus size={17} />
                                                    Assign Student
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}
                            </section>

                            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                                <div className="border-b border-slate-100 p-5">
                                    <h2 className="font-bold text-slate-900">
                                        Examination Assignments
                                    </h2>

                                    <p className="mt-1 text-xs text-slate-500">
                                        View assigned students and revoke access where permitted.
                                    </p>
                                </div>

                                {assignmentsError && (
                                    <div
                                        role="alert"
                                        className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                                    >
                                        {assignmentsError}
                                    </div>
                                )}

                                {assignmentsLoading ? (
                                    <div className="p-12 text-center text-sm text-slate-500">
                                        Loading assignments...
                                    </div>
                                ) : assignmentsError ? (
                                    <div className="p-8 text-center text-sm text-slate-500">
                                        Assignment records could not be displayed.
                                    </div>
                                ) : assignments.length === 0 ? (
                                    <div className="p-12 text-center">
                                        <Users
                                            size={38}
                                            className="mx-auto text-slate-300"
                                        />

                                        <p className="mt-3 font-semibold text-slate-700">
                                            No students assigned yet
                                        </p>

                                        <p className="mt-1 text-sm text-slate-500">
                                            Assign an eligible student to get started.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[850px] text-left">
                                            <thead className="bg-slate-50">
                                                <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                    <th className="px-5 py-4">
                                                        Student
                                                    </th>
                                                    <th className="px-5 py-4">
                                                        Assigned By
                                                    </th>
                                                    <th className="px-5 py-4">
                                                        Assigned At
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
                                                {assignments.map(
                                                    (assignment) => (
                                                        <tr
                                                            key={
                                                                assignment.assignmentId
                                                            }
                                                            className="hover:bg-slate-50"
                                                        >
                                                            <td className="px-5 py-4">
                                                                <p className="text-sm font-semibold text-slate-800">
                                                                    {assignment.studentName}
                                                                </p>

                                                                <p className="mt-1 text-xs text-slate-500">
                                                                    {assignment.studentEmail}
                                                                </p>
                                                            </td>

                                                            <td className="px-5 py-4 text-sm text-slate-600">
                                                                {assignment.assignedByName}
                                                            </td>

                                                            <td className="px-5 py-4 text-sm text-slate-600">
                                                                {formatDate(
                                                                    assignment.assignedAt,
                                                                )}
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                <span
                                                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${assignment.active
                                                                            ? 'bg-emerald-50 text-emerald-700'
                                                                            : 'bg-slate-100 text-slate-600'
                                                                        }`}
                                                                >
                                                                    {assignment.active
                                                                        ? 'ACTIVE'
                                                                        : 'REVOKED'}
                                                                </span>
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                {assignment.active &&
                                                                    canManageAssignments ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setActionError('')
                                                                            setAssignmentToRevoke(
                                                                                assignment,
                                                                            )
                                                                        }}
                                                                        className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                                                                    >
                                                                        Revoke
                                                                    </button>
                                                                ) : (
                                                                    <span className="text-xs text-slate-400">
                                                                        —
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ),
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </section>
                        </>
                    )}
                </section>
            </main>

            {assignmentToRevoke && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="revoke-assignment-title"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <h2
                                    id="revoke-assignment-title"
                                    className="text-lg font-bold text-slate-900"
                                >
                                    Revoke Assignment
                                </h2>

                                <p className="mt-2 text-sm text-slate-500">
                                    Confirm that you want to revoke
                                    this student's examination access.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    if (!revoking) {
                                        setAssignmentToRevoke(null)
                                        setActionError('')
                                    }
                                }}
                                disabled={revoking}
                                aria-label="Close confirmation"
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="mt-5 rounded-xl bg-slate-50 p-4">
                            <p className="font-semibold text-slate-900">
                                {assignmentToRevoke.studentName}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                                {assignmentToRevoke.studentEmail}
                            </p>

                            <p className="mt-3 text-sm text-slate-600">
                                {assignmentToRevoke.examTitle}
                            </p>
                        </div>

                        <p className="mt-4 text-xs text-amber-700">
                            Revoked assignments cannot currently
                            be reassigned through the backend.
                        </p>

                        {actionError && (
                            <div
                                role="alert"
                                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                            >
                                {actionError}
                            </div>
                        )}

                        <div className="mt-6 flex justify-end gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    if (!revoking) {
                                        setAssignmentToRevoke(null)
                                        setActionError('')
                                    }
                                }}
                                disabled={revoking}
                                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={() =>
                                    void handleRevokeAssignment()
                                }
                                disabled={revoking}
                                className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {revoking
                                    ? 'Revoking...'
                                    : 'Confirm Revoke'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default TeacherAssignments
