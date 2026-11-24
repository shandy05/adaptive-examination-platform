
import { useState, type FormEvent } from 'react'
import axios from 'axios'
import { LoaderCircle, X } from 'lucide-react'

import questionService from '../../../services/questionService'
import type {
    QuestionDifficulty,
    QuestionResponse,
} from '../../../services/questionService'

interface QuestionFormModalProps {
    onClose: () => void
    onCreated: (question: QuestionResponse) => void
}

function QuestionFormModal({
    onClose,
    onCreated,
}: QuestionFormModalProps) {
    const [questionText, setQuestionText] = useState('')
    const [subject, setSubject] = useState('Java')
    const [topic, setTopic] = useState('')
    const [difficulty, setDifficulty] =
        useState<QuestionDifficulty>('EASY')
    const [marks, setMarks] = useState('1')
    const [options, setOptions] = useState(['', '', '', ''])
    const [correctIndex, setCorrectIndex] = useState(0)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    const updateOption = (index: number, value: string) => {
        setOptions((previous) =>
            previous.map((option, optionIndex) =>
                optionIndex === index ? value : option
            )
        )
    }

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setError('')

        const cleanedQuestion = questionText.trim()
        const cleanedSubject = subject.trim()
        const cleanedTopic = topic.trim()
        const cleanedOptions = options.map((option) => option.trim())
        const parsedMarks = Number(marks)

        if (!cleanedQuestion || !cleanedSubject || !cleanedTopic) {
            setError('Question, subject, and topic are required.')
            return
        }

        if (
            !Number.isFinite(parsedMarks) ||
            parsedMarks <= 0
        ) {
            setError('Marks must be a positive number.')
            return
        }

        if (cleanedOptions.some((option) => !option)) {
            setError('All four answer options are required.')
            return
        }

        if (new Set(cleanedOptions.map((option) => option.toLowerCase())).size !== 4) {
            setError('Answer options must be different.')
            return
        }

        try {
            setSaving(true)

            const createdQuestion = await questionService.createQuestion({
                questionText: cleanedQuestion,
                subject: cleanedSubject,
                topic: cleanedTopic,
                difficulty,
                type: 'MCQ',
                marks: parsedMarks,
                options: cleanedOptions.map((optionText, index) => ({
                    optionText,
                    correct: index === correctIndex,
                })),
            })

            onCreated(createdQuestion)
        } catch (err) {
            if (axios.isAxiosError(err)) {
                const data = err.response?.data as
                    | { error?: string; message?: string }
                    | undefined

                setError(
                    data?.error ||
                    data?.message ||
                    'Unable to create the question.',
                )
            } else {
                setError('An unexpected error occurred.')
            }
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="question-form-title"
                className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
                <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2
                            id="question-form-title"
                            className="text-lg font-bold text-slate-900"
                        >
                            Create Question
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            Add a multiple-choice question to the Question Bank
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={saving}
                        aria-label="Close question form"
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form
                    id="question-form"
                    onSubmit={(event) => void handleSubmit(event)}
                    className="space-y-5 overflow-y-auto p-6"
                >
                    {error && (
                        <div
                            role="alert"
                            className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                        >
                            {error}
                        </div>
                    )}

                    <div>
                        <label
                            htmlFor="question-text"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                        >
                            Question
                        </label>
                        <textarea
                            id="question-text"
                            value={questionText}
                            onChange={(event) =>
                                setQuestionText(event.target.value)
                            }
                            required
                            rows={3}
                            placeholder="Enter your question..."
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="question-subject"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Subject
                            </label>
                            <input
                                id="question-subject"
                                value={subject}
                                onChange={(event) =>
                                    setSubject(event.target.value)
                                }
                                required
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="question-topic"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Topic
                            </label>
                            <input
                                id="question-topic"
                                value={topic}
                                onChange={(event) =>
                                    setTopic(event.target.value)
                                }
                                required
                                placeholder="e.g. OOP"
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="question-difficulty"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Difficulty
                            </label>
                            <select
                                id="question-difficulty"
                                value={difficulty}
                                onChange={(event) =>
                                    setDifficulty(
                                        event.target.value as QuestionDifficulty,
                                    )
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                            >
                                <option value="EASY">Easy</option>
                                <option value="MEDIUM">Medium</option>
                                <option value="HARD">Hard</option>
                            </select>
                        </div>

                        <div>
                            <label
                                htmlFor="question-marks"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Marks
                            </label>
                            <input
                                id="question-marks"
                                type="number"
                                min="0.01"
                                step="any"
                                value={marks}
                                onChange={(event) =>
                                    setMarks(event.target.value)
                                }
                                required
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>

                    <fieldset className="space-y-3">
                        <legend className="mb-2 text-sm font-semibold text-slate-700">
                            Answer Options
                        </legend>

                        <p className="text-xs text-slate-500">
                            Select the radio button beside the correct answer.
                        </p>

                        {options.map((option, index) => (
                            <div
                                key={index}
                                className="flex items-center gap-3"
                            >
                                <input
                                    type="radio"
                                    name="correct-answer"
                                    checked={correctIndex === index}
                                    onChange={() => setCorrectIndex(index)}
                                    aria-label={`Option ${index + 1} is correct`}
                                    className="h-4 w-4 accent-blue-600"
                                />

                                <span className="w-5 text-sm font-semibold text-slate-500">
                                    {String.fromCharCode(65 + index)}
                                </span>

                                <input
                                    type="text"
                                    value={option}
                                    onChange={(event) =>
                                        updateOption(index, event.target.value)
                                    }
                                    required
                                    placeholder={`Option ${index + 1}`}
                                    aria-label={`Answer option ${index + 1}`}
                                    className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                                />
                            </div>
                        ))}
                    </fieldset>
                </form>

                <div className="flex shrink-0 justify-end gap-3 border-t border-slate-100 px-6 py-4">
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
                        form="question-form"
                        disabled={saving}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        {saving && (
                            <LoaderCircle
                                size={17}
                                className="animate-spin"
                            />
                        )}
                        {saving ? 'Creating...' : 'Create Question'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default QuestionFormModal
