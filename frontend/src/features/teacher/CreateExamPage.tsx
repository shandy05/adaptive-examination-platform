
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { isAxiosError } from 'axios'
import {
    ArrowLeft,
    BookOpen,
    CheckCircle2,
    Menu,
    Save,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import teacherService from '../../services/teacherService'
import type { CreateExamRequest } from '../../services/teacherService'
import type {
    ExamResponse,
    QuestionSelectionMode,
} from '../../types/exam'

interface FormValues {
    title: string
    description: string
    subject: string
    durationMinutes: string
    totalMarks: string
    startTime: string
    endTime: string
    selectionMode: QuestionSelectionMode
    adaptiveQuestionCount: string
}

type FormErrors = Partial<
    Record<keyof FormValues, string>
>

const initialValues: FormValues = {
    title: '',
    description: '',
    subject: '',
    durationMinutes: '60',
    totalMarks: '30',
    startTime: '',
    endTime: '',
    selectionMode: 'FIXED',
    adaptiveQuestionCount: '10',
}

const inputClass =
    'mt-2 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

const labelClass =
    'block text-sm font-semibold text-slate-700'

function validateForm(
    values: FormValues,
): FormErrors {
    const errors: FormErrors = {}

    if (!values.title.trim()) {
        errors.title = 'Examination title is required.'
    }

    if (!values.subject.trim()) {
        errors.subject = 'Subject is required.'
    }

    const duration = Number(values.durationMinutes)

    if (
        !values.durationMinutes ||
        !Number.isInteger(duration) ||
        duration <= 0
    ) {
        errors.durationMinutes =
            'Enter a valid duration in whole minutes.'
    }

    const marks = Number(values.totalMarks)

    if (
        !values.totalMarks ||
        !Number.isFinite(marks) ||
        marks <= 0
    ) {
        errors.totalMarks =
            'Total marks must be greater than zero.'
    }

    if (!values.startTime) {
        errors.startTime = 'Start time is required.'
    }

    if (!values.endTime) {
        errors.endTime = 'End time is required.'
    }

    if (values.startTime && values.endTime) {
        const start = new Date(
            values.startTime,
        ).getTime()

        const end = new Date(
            values.endTime,
        ).getTime()

        if (
            !Number.isFinite(start) ||
            !Number.isFinite(end)
        ) {
            errors.endTime =
                'Enter valid examination dates.'
        } else if (end <= start) {
            errors.endTime =
                'End time must be after start time.'
        } else if (
            Number.isInteger(duration) &&
            duration > 0 &&
            end - start < duration * 60_000
        ) {
            errors.endTime =
                'The examination window must be at least as long as the exam duration.'
        }
    }

    if (values.selectionMode === 'ADAPTIVE') {
        const count = Number(
            values.adaptiveQuestionCount,
        )

        if (
            !values.adaptiveQuestionCount ||
            !Number.isInteger(count) ||
            count <= 0
        ) {
            errors.adaptiveQuestionCount =
                'Enter a positive whole number of adaptive questions.'
        }
    }

    return errors
}

function getRequestError(error: unknown): string {
    if (isAxiosError(error)) {
        const data: unknown = error.response?.data

        if (
            data !== null &&
            typeof data === 'object' &&
            'message' in data &&
            typeof data.message === 'string' &&
            data.message.trim()
        ) {
            return data.message
        }

        if (error.response?.status === 401) {
            return 'Your session has expired. Please log in again.'
        }

        if (error.response?.status === 403) {
            return 'You do not have permission to create examinations.'
        }
    }

    return 'Unable to create the examination. Please check your details and try again.'
}

function CreateExamPage() {
    const { logout } = useAuth()

    const [values, setValues] = useState<FormValues>({
        ...initialValues,
    })

    const [errors, setErrors] = useState<FormErrors>({})
    const [requestError, setRequestError] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [createdExam, setCreatedExam] =
        useState<ExamResponse | null>(null)

    const [mobileMenuOpen, setMobileMenuOpen] =
        useState(false)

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

    function updateField<K extends keyof FormValues>(
        field: K,
        value: FormValues[K],
    ) {
        setValues((previous) => ({
            ...previous,
            [field]: value,
        }))

        setErrors((previous) => ({
            ...previous,
            [field]: undefined,
        }))

        setRequestError('')
    }

    async function handleSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault()

        if (submitting) {
            return
        }

        const validationErrors = validateForm(values)

        setErrors(validationErrors)
        setRequestError('')

        if (Object.keys(validationErrors).length > 0) {
            return
        }

        const request: CreateExamRequest = {
            title: values.title.trim(),
            description: values.description.trim(),
            subject: values.subject.trim(),
            durationMinutes: Number(
                values.durationMinutes,
            ),
            totalMarks: Number(values.totalMarks),
            startTime: values.startTime,
            endTime: values.endTime,
            selectionMode: values.selectionMode,
            adaptiveQuestionCount:
                values.selectionMode === 'ADAPTIVE'
                    ? Number(values.adaptiveQuestionCount)
                    : null,
        }

        setSubmitting(true)

        try {
            const exam = await teacherService.createExam(
                request,
            )

            setCreatedExam(exam)
        } catch (error: unknown) {
            setRequestError(getRequestError(error))
        } finally {
            setSubmitting(false)
        }
    }

    function handleCreateAnother() {
        setValues({ ...initialValues })
        setErrors({})
        setRequestError('')
        setCreatedExam(null)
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
                <header className="flex h-20 items-center gap-4 border-b border-slate-200 bg-white px-4 sm:px-8">
                    <button
                        type="button"
                        onClick={() =>
                            setMobileMenuOpen(true)
                        }
                        aria-label="Open navigation"
                        aria-expanded={mobileMenuOpen}
                        className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
                    >
                        <Menu size={22} />
                    </button>

                    <div>
                        <h1 className="text-lg font-bold text-slate-900">
                            Create Examination
                        </h1>
                        <p className="text-xs text-slate-500">
                            Teacher Workspace
                        </p>
                    </div>
                </header>

                <div className="mx-auto max-w-5xl p-4 sm:p-8">
                    <Link
                        to="/teacher"
                        className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-blue-600"
                    >
                        <ArrowLeft size={17} />
                        Back to Dashboard
                    </Link>

                    {createdExam ? (
                        <section
                            role="status"
                            className="rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm"
                        >
                            <CheckCircle2
                                size={52}
                                className="mx-auto text-emerald-600"
                            />

                            <h2 className="mt-5 text-2xl font-bold text-slate-900">
                                Examination Created
                            </h2>

                            <p className="mt-3 text-sm text-slate-600">
                                {createdExam.title} was
                                successfully created.
                            </p>

                            <p className="mt-2 text-sm text-slate-500">
                                Exam ID: {createdExam.id}
                            </p>

                            <p className="mt-2 text-sm font-medium text-slate-700">
                                Status: {createdExam.status}
                            </p>

                            <p className="mt-4 text-sm text-slate-500">
                                Configure question rules and
                                student assignments before
                                scheduling the examination.
                            </p>

                            <div className="mt-7 flex flex-wrap justify-center gap-3">
                                <button
                                    type="button"
                                    onClick={handleCreateAnother}
                                    className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
                                >
                                    Create Another
                                </button>

                                <Link
                                    to="/teacher"
                                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Back to Dashboard
                                </Link>
                            </div>
                        </section>
                    ) : (
                        <form
                            onSubmit={handleSubmit}
                            noValidate
                            className="space-y-7"
                        >
                            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <div className="mb-6 flex items-center gap-3">
                                    <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                        <BookOpen size={22} />
                                    </div>

                                    <div>
                                        <h2 className="text-lg font-bold text-slate-900">
                                            Examination Details
                                        </h2>
                                        <p className="text-sm text-slate-500">
                                            Enter the examination information.
                                        </p>
                                    </div>
                                </div>

                                <div className="grid gap-5 md:grid-cols-2">
                                    <div className="md:col-span-2">
                                        <label
                                            htmlFor="exam-title"
                                            className={labelClass}
                                        >
                                            Examination Title *
                                        </label>

                                        <input
                                            id="exam-title"
                                            className={inputClass}
                                            value={values.title}
                                            onChange={(event) =>
                                                updateField(
                                                    'title',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Java Programming Assessment"
                                            required
                                        />

                                        {errors.title && (
                                            <p role="alert" className="mt-1 text-xs text-red-600">
                                                {errors.title}
                                            </p>
                                        )}
                                    </div>

                                    <div className="md:col-span-2">
                                        <label
                                            htmlFor="exam-description"
                                            className={labelClass}
                                        >
                                            Description
                                        </label>

                                        <textarea
                                            id="exam-description"
                                            rows={3}
                                            className={inputClass}
                                            value={values.description}
                                            onChange={(event) =>
                                                updateField(
                                                    'description',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Describe the examination objectives..."
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="exam-subject"
                                            className={labelClass}
                                        >
                                            Subject *
                                        </label>

                                        <input
                                            id="exam-subject"
                                            className={inputClass}
                                            value={values.subject}
                                            onChange={(event) =>
                                                updateField(
                                                    'subject',
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Java Programming"
                                            required
                                        />

                                        {errors.subject && (
                                            <p role="alert" className="mt-1 text-xs text-red-600">
                                                {errors.subject}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="exam-duration"
                                            className={labelClass}
                                        >
                                            Duration (Minutes) *
                                        </label>

                                        <input
                                            id="exam-duration"
                                            type="number"
                                            min="1"
                                            step="1"
                                            className={inputClass}
                                            value={values.durationMinutes}
                                            onChange={(event) =>
                                                updateField(
                                                    'durationMinutes',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        />

                                        {errors.durationMinutes && (
                                            <p role="alert" className="mt-1 text-xs text-red-600">
                                                {errors.durationMinutes}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="exam-marks"
                                            className={labelClass}
                                        >
                                            Total Marks *
                                        </label>

                                        <input
                                            id="exam-marks"
                                            type="number"
                                            min="0.01"
                                            step="0.01"
                                            className={inputClass}
                                            value={values.totalMarks}
                                            onChange={(event) =>
                                                updateField(
                                                    'totalMarks',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        />

                                        {errors.totalMarks && (
                                            <p role="alert" className="mt-1 text-xs text-red-600">
                                                {errors.totalMarks}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </section>

                            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <h2 className="text-lg font-bold text-slate-900">
                                    Examination Schedule
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Set the examination availability window.
                                </p>

                                <div className="mt-6 grid gap-5 md:grid-cols-2">
                                    <div>
                                        <label
                                            htmlFor="exam-start"
                                            className={labelClass}
                                        >
                                            Start Time *
                                        </label>

                                        <input
                                            id="exam-start"
                                            type="datetime-local"
                                            className={inputClass}
                                            value={values.startTime}
                                            onChange={(event) =>
                                                updateField(
                                                    'startTime',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        />

                                        {errors.startTime && (
                                            <p role="alert" className="mt-1 text-xs text-red-600">
                                                {errors.startTime}
                                            </p>
                                        )}
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="exam-end"
                                            className={labelClass}
                                        >
                                            End Time *
                                        </label>

                                        <input
                                            id="exam-end"
                                            type="datetime-local"
                                            className={inputClass}
                                            value={values.endTime}
                                            onChange={(event) =>
                                                updateField(
                                                    'endTime',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        />

                                        {errors.endTime && (
                                            <p role="alert" className="mt-1 text-xs text-red-600">
                                                {errors.endTime}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <p className="mt-4 text-xs text-slate-500">
                                    Dates and times are entered as local
                                    wall-clock values without timezone conversion.
                                </p>
                            </section>

                            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                                <h2 className="text-lg font-bold text-slate-900">
                                    Question Selection
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    Choose how examination questions will be selected.
                                </p>

                                <div className="mt-6 grid gap-4 md:grid-cols-2">
                                    {(['FIXED', 'ADAPTIVE'] as const).map(
                                        (mode) => (
                                            <label
                                                key={mode}
                                                className={`cursor-pointer rounded-xl border p-5 ${values.selectionMode === mode
                                                        ? 'border-blue-500 bg-blue-50'
                                                        : 'border-slate-200 bg-white'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <input
                                                        type="radio"
                                                        name="selectionMode"
                                                        value={mode}
                                                        checked={
                                                            values.selectionMode === mode
                                                        }
                                                        onChange={() =>
                                                            updateField(
                                                                'selectionMode',
                                                                mode,
                                                            )
                                                        }
                                                    />

                                                    <span className="text-sm font-bold text-slate-800">
                                                        {mode}
                                                    </span>
                                                </div>

                                                <p className="mt-3 text-xs leading-5 text-slate-500">
                                                    {mode === 'FIXED'
                                                        ? 'Questions are selected according to predefined rules.'
                                                        : 'Question difficulty adjusts based on student performance.'}
                                                </p>
                                            </label>
                                        ),
                                    )}
                                </div>

                                {values.selectionMode === 'ADAPTIVE' && (
                                    <div className="mt-6">
                                        <label
                                            htmlFor="adaptive-count"
                                            className={labelClass}
                                        >
                                            Adaptive Question Count *
                                        </label>

                                        <input
                                            id="adaptive-count"
                                            type="number"
                                            min="1"
                                            step="1"
                                            className={`${inputClass} max-w-xs`}
                                            value={
                                                values.adaptiveQuestionCount
                                            }
                                            onChange={(event) =>
                                                updateField(
                                                    'adaptiveQuestionCount',
                                                    event.target.value,
                                                )
                                            }
                                            required
                                        />

                                        {errors.adaptiveQuestionCount && (
                                            <p role="alert" className="mt-1 text-xs text-red-600">
                                                {errors.adaptiveQuestionCount}
                                            </p>
                                        )}
                                    </div>
                                )}
                            </section>

                            {requestError && (
                                <div
                                    role="alert"
                                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                                >
                                    {requestError}
                                </div>
                            )}

                            <div className="flex flex-wrap justify-end gap-3">
                                <Link
                                    to="/teacher"
                                    className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                    Cancel
                                </Link>

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    <Save size={17} />
                                    {submitting
                                        ? 'Creating...'
                                        : 'Create Examination'}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </main>
        </div>
    )
}

export default CreateExamPage
