
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
    AlertTriangle,
    Bell,
    BookOpen,
    CheckCircle2,
    Filter,
    Menu,
    Pencil,
    Plus,
    RefreshCw,
    Save,
    Search,
    Trash2,
    X,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import TeacherSidebar from './components/TeacherSidebar'
import QuestionFormModal from './components/QuestionFormModal'
import questionService from '../../services/questionService'

import type {
    QuestionDifficulty,
    QuestionRequest,
    QuestionResponse,
} from '../../services/questionService'

type DifficultyFilter = 'ALL' | QuestionDifficulty

const difficultyStyles: Record<QuestionDifficulty, string> = {
    EASY: 'bg-emerald-50 text-emerald-700',
    MEDIUM: 'bg-amber-50 text-amber-700',
    HARD: 'bg-red-50 text-red-700',
}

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

interface EditQuestionModalProps {
    question: QuestionResponse
    onClose: () => void
    onSaved: (question: QuestionResponse) => void
}

function EditQuestionModal({
    question,
    onClose,
    onSaved,
}: EditQuestionModalProps) {
    const [questionText, setQuestionText] = useState(
        question.questionText,
    )

    const [subject, setSubject] = useState(question.subject)
    const [topic, setTopic] = useState(question.topic)

    const [difficulty, setDifficulty] =
        useState<QuestionDifficulty>(question.difficulty)

    const [marks, setMarks] = useState(String(question.marks))

    const [options, setOptions] = useState<string[]>(
        Array.from(
            { length: 4 },
            (_, index) =>
                question.options[index]?.optionText ?? '',
        ),
    )

    const [correctIndex, setCorrectIndex] = useState(
        Math.max(
            0,
            question.options.findIndex(
                (option) => option.correct,
            ),
        ),
    )

    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    const updateOption = (index: number, value: string) => {
        setOptions((previous) =>
            previous.map((option, optionIndex) =>
                optionIndex === index ? value : option,
            ),
        )
    }

    const handleSave = async (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault()

        if (saving) {
            return
        }

        setError('')

        const normalizedQuestion = questionText.trim()
        const normalizedSubject = subject.trim()
        const normalizedTopic = topic.trim()

        const parsedMarks = Number(marks)

        const normalizedOptions = options.map((option) =>
            option.trim(),
        )

        if (
            !normalizedQuestion ||
            !normalizedSubject ||
            !normalizedTopic
        ) {
            setError(
                'Question text, subject, and topic are required.',
            )
            return
        }

        if (
            !Number.isFinite(parsedMarks) ||
            parsedMarks <= 0
        ) {
            setError('Marks must be greater than zero.')
            return
        }

        if (
            normalizedOptions.length !== 4 ||
            normalizedOptions.some((option) => !option)
        ) {
            setError(
                'All four answer options must be provided.',
            )
            return
        }

        const uniqueOptions = new Set(
            normalizedOptions.map((option) =>
                option.toLowerCase(),
            ),
        )

        if (uniqueOptions.size !== 4) {
            setError(
                'All four answer options must be different.',
            )
            return
        }

        if (correctIndex < 0 || correctIndex >= 4) {
            setError('Select the correct answer.')
            return
        }

        const request: QuestionRequest = {
            questionText: normalizedQuestion,
            subject: normalizedSubject,
            topic: normalizedTopic,
            difficulty,
            type: 'MCQ',
            marks: parsedMarks,
            options: normalizedOptions.map(
                (optionText, index) => ({
                    optionText,
                    correct: index === correctIndex,
                }),
            ),
        }

        try {
            setSaving(true)

            const updatedQuestion =
                await questionService.updateQuestion(
                    question.id,
                    request,
                )

            onSaved(updatedQuestion)
        } catch (err: unknown) {
            setError(
                getErrorMessage(
                    err,
                    'Unable to update this question.',
                ),
            )
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-question-title"
                className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2
                            id="edit-question-title"
                            className="text-lg font-bold text-slate-900"
                        >
                            Edit Question
                        </h2>

                        <p className="mt-1 text-xs text-slate-500">
                            Question ID: {question.id}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Close edit question"
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form
                    onSubmit={(event) => void handleSave(event)}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="space-y-5 overflow-y-auto p-6">
                        <div>
                            <label
                                htmlFor="edit-question-text"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Question Text
                            </label>

                            <textarea
                                id="edit-question-text"
                                rows={3}
                                value={questionText}
                                onChange={(event) =>
                                    setQuestionText(
                                        event.target.value,
                                    )
                                }
                                required
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                            />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="edit-question-subject"
                                    className="mb-2 block text-sm font-semibold text-slate-700"
                                >
                                    Subject
                                </label>

                                <input
                                    id="edit-question-subject"
                                    type="text"
                                    value={subject}
                                    onChange={(event) =>
                                        setSubject(
                                            event.target.value,
                                        )
                                    }
                                    required
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="edit-question-topic"
                                    className="mb-2 block text-sm font-semibold text-slate-700"
                                >
                                    Topic
                                </label>

                                <input
                                    id="edit-question-topic"
                                    type="text"
                                    value={topic}
                                    onChange={(event) =>
                                        setTopic(
                                            event.target.value,
                                        )
                                    }
                                    required
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="edit-question-difficulty"
                                    className="mb-2 block text-sm font-semibold text-slate-700"
                                >
                                    Difficulty
                                </label>

                                <select
                                    id="edit-question-difficulty"
                                    value={difficulty}
                                    onChange={(event) =>
                                        setDifficulty(
                                            event.target.value as QuestionDifficulty,
                                        )
                                    }
                                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                >
                                    <option value="EASY">
                                        Easy
                                    </option>
                                    <option value="MEDIUM">
                                        Medium
                                    </option>
                                    <option value="HARD">
                                        Hard
                                    </option>
                                </select>
                            </div>

                            <div>
                                <label
                                    htmlFor="edit-question-marks"
                                    className="mb-2 block text-sm font-semibold text-slate-700"
                                >
                                    Marks
                                </label>

                                <input
                                    id="edit-question-marks"
                                    type="number"
                                    min="0.01"
                                    step="any"
                                    value={marks}
                                    onChange={(event) =>
                                        setMarks(
                                            event.target.value,
                                        )
                                    }
                                    required
                                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                                />
                            </div>
                        </div>

                        <div>
                            <h3 className="text-sm font-semibold text-slate-800">
                                Answer Options
                            </h3>

                            <p className="mt-1 text-xs text-slate-500">
                                Select the radio button beside the correct answer.
                            </p>

                            <div className="mt-4 space-y-3">
                                {options.map((option, index) => (
                                    <div
                                        key={index}
                                        className={`flex items-center gap-3 rounded-xl border p-3 ${correctIndex === index
                                                ? 'border-emerald-300 bg-emerald-50/50'
                                                : 'border-slate-200'
                                            }`}
                                    >
                                        <input
                                            type="radio"
                                            name="edit-correct-answer"
                                            checked={
                                                correctIndex === index
                                            }
                                            onChange={() =>
                                                setCorrectIndex(index)
                                            }
                                            aria-label={`Option ${index + 1} is correct`}
                                            className="h-4 w-4 accent-emerald-600"
                                        />

                                        <span className="w-5 text-sm font-semibold text-slate-500">
                                            {String.fromCharCode(
                                                65 + index,
                                            )}
                                        </span>

                                        <input
                                            type="text"
                                            value={option}
                                            onChange={(event) =>
                                                updateOption(
                                                    index,
                                                    event.target.value,
                                                )
                                            }
                                            placeholder={`Option ${index + 1}`}
                                            required
                                            className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                            >
                                {error}
                            </div>
                        )}
                    </div>

                    <div className="flex justify-end gap-3 border-t border-slate-100 bg-white px-6 py-4">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={saving}
                            className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                        >
                            {saving ? (
                                <>
                                    <RefreshCw
                                        size={16}
                                        className="animate-spin"
                                    />
                                    Saving...
                                </>
                            ) : (
                                <>
                                    <Save size={16} />
                                    Save Changes
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

function TeacherQuestionBank() {
    const { user, logout } = useAuth()

    const [questions, setQuestions] =
        useState<QuestionResponse[]>([])

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [actionError, setActionError] = useState('')
    const [successMessage, setSuccessMessage] = useState('')

    const [mobileMenuOpen, setMobileMenuOpen] =
        useState(false)

    const [createModalOpen, setCreateModalOpen] =
        useState(false)

    const [questionToEdit, setQuestionToEdit] =
        useState<QuestionResponse | null>(null)

    const [questionToDeactivate, setQuestionToDeactivate] =
        useState<QuestionResponse | null>(null)

    const [deactivating, setDeactivating] = useState(false)

    const [searchTerm, setSearchTerm] = useState('')

    const [difficultyFilter, setDifficultyFilter] =
        useState<DifficultyFilter>('ALL')

    const fetchQuestions = async () => {
        try {
            setLoading(true)
            setError('')

            const response =
                await questionService.getAllQuestions()

            setQuestions(response)
        } catch (err: unknown) {
            setError(
                getErrorMessage(
                    err,
                    'Unable to load questions. Please check your connection and try again.',
                ),
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        let active = true

        void questionService
            .getAllQuestions()
            .then((response) => {
                if (!active) return

                setQuestions(response)
                setError('')
            })
            .catch(() => {
                if (!active) return

                setError(
                    'Unable to load questions. Please check your connection and try again.',
                )
            })
            .finally(() => {
                if (active) {
                    setLoading(false)
                }
            })

        return () => {
            active = false
        }
    }, [])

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

                if (!deactivating) {
                    setQuestionToDeactivate(null)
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
    }, [deactivating])

    const handleQuestionCreated = (
        question: QuestionResponse,
    ) => {
        setQuestions((previous) => [
            question,
            ...previous.filter(
                (item) => item.id !== question.id,
            ),
        ])

        setCreateModalOpen(false)
        setSearchTerm('')
        setDifficultyFilter('ALL')
        setActionError('')

        setSuccessMessage(
            'Question created successfully and added to the Question Bank.',
        )
    }

    const handleQuestionUpdated = (
        updatedQuestion: QuestionResponse,
    ) => {
        setQuestions((previous) =>
            previous.map((question) =>
                question.id === updatedQuestion.id
                    ? updatedQuestion
                    : question,
            ),
        )

        setQuestionToEdit(null)
        setActionError('')

        setSuccessMessage(
            `Question #${updatedQuestion.id} was updated successfully.`,
        )
    }

    const handleDeactivateQuestion = async () => {
        if (!questionToDeactivate || deactivating) {
            return
        }

        const questionId = questionToDeactivate.id

        try {
            setDeactivating(true)
            setActionError('')

            await questionService.deactivateQuestion(
                questionId,
            )

            setQuestions((previous) =>
                previous.map((question) =>
                    question.id === questionId
                        ? {
                            ...question,
                            active: false,
                        }
                        : question,
                ),
            )

            setQuestionToDeactivate(null)

            setSuccessMessage(
                `Question #${questionId} was deactivated successfully.`,
            )
        } catch (err: unknown) {
            setActionError(
                getErrorMessage(
                    err,
                    'Unable to deactivate this question.',
                ),
            )
        } finally {
            setDeactivating(false)
        }
    }

    const filteredQuestions = useMemo(() => {
        const search = searchTerm.trim().toLowerCase()

        return questions.filter((question) => {
            const matchesSearch =
                question.questionText
                    .toLowerCase()
                    .includes(search) ||
                question.subject
                    .toLowerCase()
                    .includes(search) ||
                question.topic
                    .toLowerCase()
                    .includes(search)

            const matchesDifficulty =
                difficultyFilter === 'ALL' ||
                question.difficulty === difficultyFilter

            return matchesSearch && matchesDifficulty
        })
    }, [questions, searchTerm, difficultyFilter])

    const activeCount = questions.filter(
        (question) => question.active,
    ).length

    const canManageQuestion = (
        question: QuestionResponse,
    ) => {
        return (
            question.active &&
            Boolean(user?.email) &&
            question.createdBy.toLowerCase() ===
            user?.email.toLowerCase()
        )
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
                                Question Bank
                            </h2>

                            <p className="text-xs text-slate-500">
                                Create and manage examination questions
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
                                Question Management
                            </h1>

                            <p className="mt-2 text-sm text-slate-500">
                                Build and organize your examination question bank.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <button
                                type="button"
                                onClick={() =>
                                    void fetchQuestions()
                                }
                                disabled={loading}
                                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                <RefreshCw size={16} />
                                Refresh
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setSuccessMessage('')
                                    setActionError('')
                                    setCreateModalOpen(true)
                                }}
                                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
                            >
                                <Plus size={17} />
                                Create Question
                            </button>
                        </div>
                    </div>

                    {successMessage && (
                        <div
                            role="status"
                            className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
                        >
                            <p className="text-sm font-medium text-emerald-800">
                                {successMessage}
                            </p>

                            <button
                                type="button"
                                onClick={() =>
                                    setSuccessMessage('')
                                }
                                className="text-sm font-semibold text-emerald-700 hover:underline"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    {actionError && (
                        <div
                            role="alert"
                            className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
                        >
                            <p className="text-sm text-red-700">
                                {actionError}
                            </p>

                            <button
                                type="button"
                                onClick={() =>
                                    setActionError('')
                                }
                                className="text-sm font-semibold text-red-700 hover:underline"
                            >
                                Dismiss
                            </button>
                        </div>
                    )}

                    <div className="mb-6 grid gap-4 sm:grid-cols-2">
                        <article className="rounded-2xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-slate-500">
                                    Total Questions
                                </p>

                                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                                    <BookOpen size={21} />
                                </div>
                            </div>

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {loading ? '—' : questions.length}
                            </p>
                        </article>

                        <article className="rounded-2xl border border-slate-200 bg-white p-5">
                            <div className="flex items-center justify-between">
                                <p className="text-sm font-medium text-slate-500">
                                    Active Questions
                                </p>

                                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                                    <CheckCircle2 size={21} />
                                </div>
                            </div>

                            <p className="mt-4 text-3xl font-bold text-slate-900">
                                {loading ? '—' : activeCount}
                            </p>
                        </article>
                    </div>

                    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 p-5">
                            <div>
                                <h2 className="font-bold text-slate-900">
                                    All Questions
                                </h2>

                                <p className="mt-1 text-xs text-slate-500">
                                    {loading
                                        ? 'Loading question records...'
                                        : `${filteredQuestions.length} of ${questions.length} questions`}
                                </p>
                            </div>

                            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
                                <div className="relative">
                                    <Search
                                        size={17}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <input
                                        type="text"
                                        value={searchTerm}
                                        onChange={(event) =>
                                            setSearchTerm(
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Search questions..."
                                        className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-blue-500 sm:w-64"
                                    />
                                </div>

                                <div className="relative">
                                    <Filter
                                        size={16}
                                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                    />

                                    <select
                                        value={difficultyFilter}
                                        onChange={(event) =>
                                            setDifficultyFilter(
                                                event.target.value as DifficultyFilter,
                                            )
                                        }
                                        aria-label="Filter by difficulty"
                                        className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-700 outline-none focus:border-blue-500"
                                    >
                                        <option value="ALL">
                                            All Difficulties
                                        </option>
                                        <option value="EASY">
                                            Easy
                                        </option>
                                        <option value="MEDIUM">
                                            Medium
                                        </option>
                                        <option value="HARD">
                                            Hard
                                        </option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                            >
                                {error}

                                <button
                                    type="button"
                                    onClick={() =>
                                        void fetchQuestions()
                                    }
                                    className="ml-3 font-semibold underline"
                                >
                                    Try again
                                </button>
                            </div>
                        )}

                        {loading ? (
                            <div className="p-12 text-center text-sm text-slate-500">
                                Loading questions...
                            </div>
                        ) : error && questions.length === 0 ? (
                            <div className="p-12 text-center text-sm text-slate-500">
                                Question records could not be displayed.
                            </div>
                        ) : filteredQuestions.length === 0 ? (
                            <div className="p-12 text-center">
                                <BookOpen
                                    size={38}
                                    className="mx-auto text-slate-300"
                                />

                                <p className="mt-3 font-semibold text-slate-700">
                                    {questions.length === 0
                                        ? 'No questions yet'
                                        : 'No matching questions'}
                                </p>

                                <p className="mt-1 text-sm text-slate-500">
                                    {questions.length === 0
                                        ? 'Create your first question to get started.'
                                        : 'Try adjusting your search or difficulty filter.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1050px] text-left">
                                    <thead className="bg-slate-50">
                                        <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            <th className="px-5 py-4">
                                                Question
                                            </th>
                                            <th className="px-5 py-4">
                                                Subject
                                            </th>
                                            <th className="px-5 py-4">
                                                Topic
                                            </th>
                                            <th className="px-5 py-4">
                                                Difficulty
                                            </th>
                                            <th className="px-5 py-4">
                                                Marks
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
                                        {filteredQuestions.map(
                                            (question) => (
                                                <tr
                                                    key={question.id}
                                                    className="hover:bg-slate-50"
                                                >
                                                    <td className="max-w-xs px-5 py-4">
                                                        <p
                                                            title={
                                                                question.questionText
                                                            }
                                                            className="truncate text-sm font-semibold text-slate-800"
                                                        >
                                                            {question.questionText}
                                                        </p>

                                                        <p className="mt-1 text-xs text-slate-400">
                                                            ID: {question.id}
                                                        </p>
                                                    </td>

                                                    <td className="px-5 py-4 text-sm text-slate-600">
                                                        {question.subject}
                                                    </td>

                                                    <td className="px-5 py-4 text-sm text-slate-600">
                                                        {question.topic}
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <span
                                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${difficultyStyles[question.difficulty]}`}
                                                        >
                                                            {question.difficulty}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4 text-sm text-slate-600">
                                                        {question.marks}
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <span
                                                            className={`rounded-full px-3 py-1 text-xs font-semibold ${question.active
                                                                    ? 'bg-emerald-50 text-emerald-700'
                                                                    : 'bg-slate-100 text-slate-600'
                                                                }`}
                                                        >
                                                            {question.active
                                                                ? 'ACTIVE'
                                                                : 'INACTIVE'}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        {canManageQuestion(
                                                            question,
                                                        ) ? (
                                                            <div className="flex items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setSuccessMessage('')
                                                                        setActionError('')
                                                                        setQuestionToEdit(
                                                                            question,
                                                                        )
                                                                    }}
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                                                    aria-label={`Edit question ${question.id}`}
                                                                >
                                                                    <Pencil
                                                                        size={14}
                                                                    />
                                                                    Edit
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setSuccessMessage('')
                                                                        setActionError('')
                                                                        setQuestionToDeactivate(
                                                                            question,
                                                                        )
                                                                    }}
                                                                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                                                                    aria-label={`Deactivate question ${question.id}`}
                                                                >
                                                                    <Trash2
                                                                        size={14}
                                                                    />
                                                                    Deactivate
                                                                </button>
                                                            </div>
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
                </section>
            </main>

            {createModalOpen && (
                <QuestionFormModal
                    onClose={() =>
                        setCreateModalOpen(false)
                    }
                    onCreated={handleQuestionCreated}
                />
            )}

            {questionToEdit && (
                <EditQuestionModal
                    key={questionToEdit.id}
                    question={questionToEdit}
                    onClose={() =>
                        setQuestionToEdit(null)
                    }
                    onSaved={handleQuestionUpdated}
                />
            )}

            {questionToDeactivate && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="deactivate-question-title"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex items-center gap-3">
                                <div className="rounded-xl bg-red-50 p-3 text-red-600">
                                    <AlertTriangle size={23} />
                                </div>

                                <div>
                                    <h2
                                        id="deactivate-question-title"
                                        className="text-lg font-bold text-slate-900"
                                    >
                                        Deactivate Question
                                    </h2>

                                    <p className="mt-1 text-xs text-slate-500">
                                        Question ID: {questionToDeactivate.id}
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    if (!deactivating) {
                                        setQuestionToDeactivate(null)
                                        setActionError('')
                                    }
                                }}
                                disabled={deactivating}
                                aria-label="Close deactivation confirmation"
                                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <p className="mt-5 text-sm text-slate-700">
                            Are you sure you want to deactivate this question?
                        </p>

                        <div className="mt-4 rounded-xl bg-slate-50 p-4">
                            <p className="text-sm font-semibold text-slate-900">
                                {questionToDeactivate.questionText}
                            </p>

                            <p className="mt-2 text-xs text-slate-500">
                                {questionToDeactivate.subject}
                                {' · '}
                                {questionToDeactivate.difficulty}
                            </p>
                        </div>

                        <p className="mt-4 text-xs leading-5 text-amber-700">
                            This question will no longer be active
                            for future question selection. Deactivation
                            may affect examination question availability,
                            and the current interface has no
                            reactivation option.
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
                                    if (!deactivating) {
                                        setQuestionToDeactivate(null)
                                        setActionError('')
                                    }
                                }}
                                disabled={deactivating}
                                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="button"
                                onClick={() =>
                                    void handleDeactivateQuestion()
                                }
                                disabled={deactivating}
                                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                            >
                                {deactivating ? (
                                    <>
                                        <RefreshCw
                                            size={16}
                                            className="animate-spin"
                                        />
                                        Deactivating...
                                    </>
                                ) : (
                                    <>
                                        <Trash2 size={16} />
                                        Confirm Deactivate
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default TeacherQuestionBank
