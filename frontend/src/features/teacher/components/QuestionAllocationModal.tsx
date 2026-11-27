
import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import {
    AlertCircle,
    BookOpen,
    LoaderCircle,
    RefreshCw,
    X,
} from 'lucide-react'

import teacherService from '../../../services/teacherService'

import type {
    ExamQuestionRuleRequest,
    QuestionDifficulty,
} from '../../../services/teacherService'

import type { ExamResponse } from '../../../types/exam'

interface QuestionAllocationModalProps {
    exam: ExamResponse
    onClose: () => void
    onSaved: () => void
}

type QuestionCounts = Record<QuestionDifficulty, string>

const difficulties: QuestionDifficulty[] = [
    'EASY',
    'MEDIUM',
    'HARD',
]

function emptyCounts(): QuestionCounts {
    return {
        EASY: '0',
        MEDIUM: '0',
        HARD: '0',
    }
}

function getErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const data = error.response?.data as
            | { message?: string; error?: string }
            | undefined

        if (data?.message) {
            return data.message
        }

        if (data?.error) {
            return data.error
        }

        if (error.response?.status === 401) {
            return 'Your session has expired. Please log in again.'
        }

        if (error.response?.status === 403) {
            return 'You do not have permission to modify this examination.'
        }
    }

    return 'Unable to save question allocation. Please try again.'
}

function QuestionAllocationModal({
    exam,
    onClose,
    onSaved,
}: QuestionAllocationModalProps) {
    const [counts, setCounts] = useState<QuestionCounts>(
        emptyCounts,
    )

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)

    const [error, setError] = useState('')
    const [loadError, setLoadError] = useState('')

    const [loadAttempt, setLoadAttempt] = useState(0)

    /*
     * Load existing examination question rules.
     */
    useEffect(() => {
        let active = true

        void teacherService
            .getExamQuestionRules(exam.id)
            .then((rules) => {
                if (!active) {
                    return
                }

                const nextCounts = emptyCounts()

                rules.forEach((rule) => {
                    if (rule.difficulty in nextCounts) {
                        nextCounts[rule.difficulty] = String(
                            rule.questionCount,
                        )
                    }
                })

                setCounts(nextCounts)
                setLoadError('')
            })
            .catch(() => {
                if (!active) {
                    return
                }

                setLoadError(
                    'Unable to load existing question allocation. Retry before making changes.',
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
    }, [exam.id, loadAttempt])

    /*
     * Close modal using Escape when not saving.
     */
    useEffect(() => {
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !saving) {
                onClose()
            }
        }

        window.addEventListener('keydown', handleEscape)

        return () => {
            window.removeEventListener(
                'keydown',
                handleEscape,
            )
        }
    }, [onClose, saving])

    /*
     * Retry loading the saved question rules.
     */
    const handleRetry = () => {
        if (loading || saving) {
            return
        }

        setLoading(true)
        setLoadError('')
        setError('')

        setLoadAttempt((previous) => previous + 1)
    }

    /*
     * Update question allocation.
     */
    const updateCount = (
        difficulty: QuestionDifficulty,
        value: string,
    ) => {
        setCounts((previous) => ({
            ...previous,
            [difficulty]: value,
        }))

        setError('')
    }

    /*
     * Calculate total allocated questions.
     */
    const totalQuestions = difficulties.reduce(
        (total, difficulty) => {
            const count = Number(counts[difficulty])

            if (
                Number.isSafeInteger(count) &&
                count >= 0
            ) {
                return total + count
            }

            return total
        },
        0,
    )

    const adaptiveTarget =
        exam.selectionMode === 'ADAPTIVE'
            ? exam.adaptiveQuestionCount
            : null

    /*
     * Validate and save question allocation.
     */
    const handleSubmit = async (
        event: FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault()

        if (loading || saving || loadError) {
            return
        }

        setError('')

        const rules: ExamQuestionRuleRequest[] = []

        let allocatedTotal = 0

        for (const difficulty of difficulties) {
            const rawCount = counts[difficulty].trim()

            if (!/^\d+$/.test(rawCount)) {
                setError(
                    'Question counts must be non-negative whole numbers.',
                )
                return
            }

            const count = Number(rawCount)

            if (
                !Number.isSafeInteger(count) ||
                count < 0
            ) {
                setError(
                    'Enter valid non-negative whole numbers for all difficulty levels.',
                )
                return
            }

            allocatedTotal += count

            if (!Number.isSafeInteger(allocatedTotal)) {
                setError(
                    'The total question count is too large.',
                )
                return
            }

            if (count > 0) {
                rules.push({
                    difficulty,
                    questionCount: count,
                })
            }
        }

        /*
         * At least one difficulty must contain questions.
         */
        if (allocatedTotal === 0) {
            setError(
                'Allocate at least one question before saving.',
            )
            return
        }

        /*
         * Adaptive examinations require a valid target.
         */
        if (exam.selectionMode === 'ADAPTIVE') {
            if (
                adaptiveTarget === null ||
                !Number.isSafeInteger(adaptiveTarget) ||
                adaptiveTarget <= 0
            ) {
                setError(
                    'This adaptive examination has an invalid question target. Update the examination details first.',
                )
                return
            }

            if (allocatedTotal < adaptiveTarget) {
                setError(
                    `Allocate at least ${adaptiveTarget} questions for this adaptive examination.`,
                )
                return
            }
        }

        /*
         * Save using the existing teacher service.
         */
        try {
            setSaving(true)

            await teacherService.saveExamQuestionRules(
                exam.id,
                rules,
            )

            onSaved()
        } catch (err: unknown) {
            setError(getErrorMessage(err))
        } finally {
            setSaving(false)
        }
    }

    return (
        <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4"
            role="presentation"
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="allocation-title"
                className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                    <div className="min-w-0">
                        <h2
                            id="allocation-title"
                            className="text-lg font-bold text-slate-900"
                        >
                            Question Allocation
                        </h2>

                        <p className="mt-1 break-words text-sm text-slate-500">
                            {exam.title}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Close question allocation"
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Form */}
                <form
                    id="allocation-form"
                    onSubmit={(event) =>
                        void handleSubmit(event)
                    }
                    className="space-y-5 p-6"
                >
                    {/* Validation and API Errors */}
                    {error && (
                        <div
                            role="alert"
                            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
                        >
                            <AlertCircle
                                size={19}
                                className="mt-0.5 shrink-0 text-red-600"
                            />

                            <p className="text-sm text-red-700">
                                {error}
                            </p>
                        </div>
                    )}

                    {loading ? (
                        <div
                            role="status"
                            className="flex items-center justify-center gap-3 py-10 text-sm text-slate-500"
                        >
                            <LoaderCircle
                                size={21}
                                className="animate-spin"
                            />

                            Loading question allocation...
                        </div>
                    ) : loadError ? (
                        <div
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 p-5"
                        >
                            <div className="flex items-start gap-3">
                                <AlertCircle
                                    size={20}
                                    className="mt-0.5 shrink-0 text-red-600"
                                />

                                <p className="text-sm text-red-700">
                                    {loadError}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={handleRetry}
                                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
                            >
                                <RefreshCw size={15} />
                                Retry Loading
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* Explanation */}
                            <div className="rounded-xl bg-blue-50 p-4">
                                <div className="flex items-start gap-3">
                                    <BookOpen
                                        size={20}
                                        className="mt-0.5 shrink-0 text-blue-600"
                                    />

                                    <p className="text-sm leading-6 text-blue-800">
                                        Specify the number of questions
                                        for each difficulty level.
                                        Only active questions matching
                                        the examination subject are
                                        eligible.
                                    </p>
                                </div>
                            </div>

                            {/* Exam Details */}
                            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 p-4">
                                <div>
                                    <p className="text-xs text-slate-500">
                                        Selection Mode
                                    </p>

                                    <p className="mt-1 text-sm font-bold text-slate-800">
                                        {exam.selectionMode}
                                    </p>
                                </div>

                                <div>
                                    <p className="text-xs text-slate-500">
                                        Total Marks
                                    </p>

                                    <p className="mt-1 text-sm font-bold text-slate-800">
                                        {exam.totalMarks}
                                    </p>
                                </div>
                            </div>

                            {/* Difficulty Inputs */}
                            <div className="space-y-5">
                                {difficulties.map(
                                    (difficulty) => (
                                        <div
                                            key={difficulty}
                                            className="flex items-center justify-between gap-4"
                                        >
                                            <label
                                                htmlFor={`count-${difficulty}`}
                                                className="text-sm font-semibold text-slate-700"
                                            >
                                                {difficulty.charAt(0) +
                                                    difficulty
                                                        .slice(1)
                                                        .toLowerCase()}
                                                {' '}Questions
                                            </label>

                                            <input
                                                id={`count-${difficulty}`}
                                                type="number"
                                                min="0"
                                                step="1"
                                                required
                                                disabled={saving}
                                                value={
                                                    counts[difficulty]
                                                }
                                                onChange={(event) =>
                                                    updateCount(
                                                        difficulty,
                                                        event.target.value,
                                                    )
                                                }
                                                className="w-28 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:opacity-60"
                                            />
                                        </div>
                                    ),
                                )}
                            </div>

                            {/* Total Allocation */}
                            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
                                <span className="text-sm font-semibold text-slate-700">
                                    Total Allocated Questions
                                </span>

                                <span className="text-xl font-bold text-slate-900">
                                    {Number.isSafeInteger(totalQuestions)
                                        ? totalQuestions
                                        : '—'}
                                </span>
                            </div>

                            {/* Adaptive Count Information */}
                            {exam.selectionMode === 'ADAPTIVE' && (
                                <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
                                    <p className="text-sm font-semibold text-indigo-800">
                                        Adaptive Examination
                                    </p>

                                    <p className="mt-2 text-xs leading-5 text-indigo-700">
                                        Required question target:{' '}
                                        <strong>
                                            {adaptiveTarget ??
                                                'Not configured'}
                                        </strong>
                                    </p>

                                    <p className="mt-2 text-xs leading-5 text-indigo-700">
                                        Your total allocation must be
                                        at least the adaptive question
                                        target.
                                    </p>
                                </div>
                            )}

                            {/* Availability Notice */}
                            <p className="text-xs leading-5 text-slate-500">
                                Actual question availability and
                                examination rules are validated by
                                the backend when you save or schedule
                                the examination.
                            </p>
                        </>
                    )}
                </form>

                {/* Footer */}
                <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 px-6 py-4">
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
                        form="allocation-form"
                        disabled={
                            loading ||
                            saving ||
                            Boolean(loadError)
                        }
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {saving && (
                            <LoaderCircle
                                size={17}
                                className="animate-spin"
                            />
                        )}

                        {saving
                            ? 'Saving...'
                            : 'Save Allocation'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default QuestionAllocationModal
