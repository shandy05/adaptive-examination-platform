
import { useEffect, useState, type FormEvent } from 'react'
import axios from 'axios'
import { BookOpen, LoaderCircle, X } from 'lucide-react'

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

const difficulties: QuestionDifficulty[] = [
    'EASY',
    'MEDIUM',
    'HARD',
]

function QuestionAllocationModal({
    exam,
    onClose,
    onSaved,
}: QuestionAllocationModalProps) {
    const [counts, setCounts] = useState<Record<QuestionDifficulty, string>>({
        EASY: '0',
        MEDIUM: '0',
        HARD: '0',
    })

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        let active = true

        const loadRules = async () => {
            try {
                const rules = await teacherService.getExamQuestionRules(exam.id)

                if (!active) return

                const nextCounts: Record<QuestionDifficulty, string> = {
                    EASY: '0',
                    MEDIUM: '0',
                    HARD: '0',
                }

                rules.forEach((rule) => {
                    nextCounts[rule.difficulty] = String(rule.questionCount)
                })

                setCounts(nextCounts)
            } catch {
                if (active) {
                    setError('Unable to load existing question allocation.')
                }
            } finally {
                if (active) {
                    setLoading(false)
                }
            }
        }

        void loadRules()

        return () => {
            active = false
        }
    }, [exam.id])

    const totalQuestions = difficulties.reduce((total, difficulty) => {
        const count = Number(counts[difficulty])

        return total + (Number.isFinite(count) && count > 0 ? count : 0)
    }, 0)

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setError('')

        const rules: ExamQuestionRuleRequest[] = []

        for (const difficulty of difficulties) {
            const rawCount = counts[difficulty].trim()
            const count = Number(rawCount)

            if (
                rawCount === '' ||
                !Number.isSafeInteger(count) ||
                count < 0
            ) {
                setError('Question counts must be non-negative whole numbers.')
                return
            }

            if (count > 0) {
                rules.push({
                    difficulty,
                    questionCount: count,
                })
            }
        }

        if (rules.length === 0) {
            setError('Allocate at least one question.')
            return
        }

        if (
            exam.selectionMode === 'ADAPTIVE' &&
            exam.adaptiveQuestionCount !== null &&
            totalQuestions < exam.adaptiveQuestionCount
        ) {
            setError(
                `Allocate at least ${exam.adaptiveQuestionCount} questions for this adaptive examination.`,
            )
            return
        }

        try {
            setSaving(true)

            await teacherService.saveExamQuestionRules(exam.id, rules)

            onSaved()
        } catch (err) {
            if (axios.isAxiosError(err)) {
                const data = err.response?.data as
                    | { message?: string; error?: string }
                    | undefined

                setError(
                    data?.message ||
                    data?.error ||
                    'Unable to save question allocation.',
                )
            } else {
                setError('An unexpected error occurred.')
            }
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
                className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2
                            id="allocation-title"
                            className="text-lg font-bold text-slate-900"
                        >
                            Question Allocation
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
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

                <form
                    id="allocation-form"
                    onSubmit={(event) => void handleSubmit(event)}
                    className="space-y-5 p-6"
                >
                    {error && (
                        <div
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                        >
                            {error}
                        </div>
                    )}

                    {loading ? (
                        <div className="flex items-center justify-center gap-3 py-8 text-sm text-slate-500">
                            <LoaderCircle
                                size={20}
                                className="animate-spin"
                            />
                            Loading question allocation...
                        </div>
                    ) : (
                        <>
                            <div className="rounded-xl bg-blue-50 p-4">
                                <div className="flex items-start gap-3">
                                    <BookOpen
                                        size={20}
                                        className="mt-0.5 shrink-0 text-blue-600"
                                    />
                                    <p className="text-sm text-blue-800">
                                        Specify how many questions to select
                                        from each difficulty level.
                                        Only active questions matching
                                        the examination subject are eligible.
                                    </p>
                                </div>
                            </div>

                            {difficulties.map((difficulty) => (
                                <div
                                    key={difficulty}
                                    className="flex items-center justify-between gap-4"
                                >
                                    <label
                                        htmlFor={`count-${difficulty}`}
                                        className="text-sm font-semibold text-slate-700"
                                    >
                                        {difficulty.charAt(0) +
                                            difficulty.slice(1).toLowerCase()}
                                        {' '}Questions
                                    </label>

                                    <input
                                        id={`count-${difficulty}`}
                                        type="number"
                                        min="0"
                                        step="1"
                                        required
                                        value={counts[difficulty]}
                                        onChange={(event) =>
                                            setCounts((previous) => ({
                                                ...previous,
                                                [difficulty]: event.target.value,
                                            }))
                                        }
                                        className="w-28 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                                    />
                                </div>
                            ))}

                            <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4">
                                <span className="text-sm font-semibold text-slate-700">
                                    Total Allocated Questions
                                </span>
                                <span className="text-xl font-bold text-slate-900">
                                    {totalQuestions}
                                </span>
                            </div>

                            {exam.selectionMode === 'ADAPTIVE' && (
                                <p className="text-xs text-slate-500">
                                    Adaptive question target:{' '}
                                    {exam.adaptiveQuestionCount ?? 'Not set'}
                                </p>
                            )}
                        </>
                    )}
                </form>

                <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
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
                        disabled={loading || saving || Boolean(error && loading)}
                        className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        {saving && (
                            <LoaderCircle
                                size={17}
                                className="animate-spin"
                            />
                        )}
                        {saving ? 'Saving...' : 'Save Allocation'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default QuestionAllocationModal
