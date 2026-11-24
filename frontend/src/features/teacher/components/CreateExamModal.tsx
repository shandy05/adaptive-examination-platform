
import { useState, type FormEvent } from 'react'
import axios from 'axios'
import { CalendarDays, LoaderCircle, X } from 'lucide-react'

import teacherService from '../../../services/teacherService'
import type { CreateExamRequest } from '../../../services/teacherService'
import type {
    ExamResponse,
    QuestionSelectionMode,
} from '../../../types/exam'

interface CreateExamModalProps {
    onClose: () => void
    onCreated: (exam: ExamResponse) => void
    examToEdit?: ExamResponse | null
    onUpdated?: (exam: ExamResponse) => void
}

function CreateExamModal({
    onClose,
    onCreated,
    examToEdit = null,
    onUpdated,
}: CreateExamModalProps) {
    const isEditing = examToEdit !== null

    const [title, setTitle] = useState(examToEdit?.title ?? '')
    const [description, setDescription] = useState(
        examToEdit?.description ?? '',
    )
    const [subject, setSubject] = useState(examToEdit?.subject ?? '')
    const [durationMinutes, setDurationMinutes] = useState(
        String(examToEdit?.durationMinutes ?? 60),
    )
    const [totalMarks, setTotalMarks] = useState(
        String(examToEdit?.totalMarks ?? 100),
    )
    const [startTime, setStartTime] = useState(
        examToEdit?.startTime?.slice(0, 16) ?? '',
    )
    const [endTime, setEndTime] = useState(
        examToEdit?.endTime?.slice(0, 16) ?? '',
    )
    const [selectionMode, setSelectionMode] =
        useState<QuestionSelectionMode>(
            examToEdit?.selectionMode ?? 'FIXED',
        )
    const [adaptiveQuestionCount, setAdaptiveQuestionCount] = useState(
        String(examToEdit?.adaptiveQuestionCount ?? 10),
    )

    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setError('')

        const duration = Number(durationMinutes)
        const marks = Number(totalMarks)

        if (!title.trim() || !subject.trim()) {
            setError('Examination title and subject are required.')
            return
        }

        if (title.trim().length > 150 || subject.trim().length > 100) {
            setError('Title or subject exceeds the maximum allowed length.')
            return
        }

        if (description.length > 5000) {
            setError('Description must not exceed 5000 characters.')
            return
        }

        if (!Number.isSafeInteger(duration) || duration <= 0) {
            setError('Duration must be a positive whole number.')
            return
        }

        if (!Number.isFinite(marks) || marks <= 0) {
            setError('Total marks must be a positive number.')
            return
        }

        if (!startTime || !endTime) {
            setError('Start and end dates are required.')
            return
        }

        const start = new Date(startTime)
        const end = new Date(endTime)

        if (
            Number.isNaN(start.getTime()) ||
            Number.isNaN(end.getTime()) ||
            end <= start
        ) {
            setError('End date and time must be after the start date and time.')
            return
        }

        const questionCount = Number(adaptiveQuestionCount)

        if (
            selectionMode === 'ADAPTIVE' &&
            (!Number.isSafeInteger(questionCount) || questionCount <= 0)
        ) {
            setError('Adaptive question count must be a positive whole number.')
            return
        }

        const request: CreateExamRequest = {
            title: title.trim(),
            description: description.trim(),
            subject: subject.trim(),
            durationMinutes: duration,
            totalMarks: marks,
            startTime,
            endTime,
            selectionMode,
            adaptiveQuestionCount:
                selectionMode === 'ADAPTIVE' ? questionCount : null,
        }

        try {
            setSubmitting(true)

            if (examToEdit) {
                const updatedExam = await teacherService.updateExam(
                    examToEdit.id,
                    request,
                )

                onUpdated?.(updatedExam)
            } else {
                const createdExam = await teacherService.createExam(request)
                onCreated(createdExam)
            }
        } catch (err) {
            if (axios.isAxiosError(err)) {
                const data = err.response?.data as
                    | { message?: string; error?: string }
                    | undefined

                setError(
                    data?.message ||
                    data?.error ||
                    `Unable to ${isEditing ? 'update' : 'create'} the examination. Please try again.`,
                )
            } else {
                setError('An unexpected error occurred. Please try again.')
            }
        } finally {
            setSubmitting(false)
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
                aria-labelledby="exam-form-title"
                className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
                <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                    <div>
                        <h2
                            id="exam-form-title"
                            className="text-lg font-bold text-slate-900"
                        >
                            {isEditing
                                ? 'Edit Examination'
                                : 'Create Examination'}
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {isEditing
                                ? 'Update your draft examination details.'
                                : 'Configure a new draft examination.'}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        aria-label="Close form"
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                    >
                        <X size={20} />
                    </button>
                </div>

                <form
                    id="exam-form"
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
                            htmlFor="exam-title"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                        >
                            Examination Title *
                        </label>
                        <input
                            id="exam-title"
                            required
                            maxLength={150}
                            value={title}
                            onChange={(event) => setTitle(event.target.value)}
                            placeholder="e.g. Java Fundamentals Assessment"
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="exam-subject"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                        >
                            Subject *
                        </label>
                        <input
                            id="exam-subject"
                            required
                            maxLength={100}
                            value={subject}
                            onChange={(event) => setSubject(event.target.value)}
                            placeholder="e.g. Java"
                            className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="exam-description"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                        >
                            Description
                        </label>
                        <textarea
                            id="exam-description"
                            rows={3}
                            maxLength={5000}
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            placeholder="Describe the examination..."
                            className="w-full resize-y rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                        />
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="exam-duration"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Duration (minutes) *
                            </label>
                            <input
                                id="exam-duration"
                                type="number"
                                required
                                min="1"
                                step="1"
                                value={durationMinutes}
                                onChange={(event) =>
                                    setDurationMinutes(event.target.value)
                                }
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="exam-marks"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Total Marks *
                            </label>
                            <input
                                id="exam-marks"
                                type="number"
                                required
                                min="0.01"
                                step="any"
                                value={totalMarks}
                                onChange={(event) => setTotalMarks(event.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="exam-start"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Start Date & Time *
                            </label>
                            <input
                                id="exam-start"
                                type="datetime-local"
                                required
                                value={startTime}
                                onChange={(event) => setStartTime(event.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>

                        <div>
                            <label
                                htmlFor="exam-end"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                End Date & Time *
                            </label>
                            <input
                                id="exam-end"
                                type="datetime-local"
                                required
                                value={endTime}
                                onChange={(event) => setEndTime(event.target.value)}
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="exam-selection-mode"
                            className="mb-2 block text-sm font-semibold text-slate-700"
                        >
                            Question Selection Mode *
                        </label>
                        <select
                            id="exam-selection-mode"
                            value={selectionMode}
                            onChange={(event) =>
                                setSelectionMode(
                                    event.target.value as QuestionSelectionMode,
                                )
                            }
                            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
                        >
                            <option value="FIXED">Fixed</option>
                            <option value="ADAPTIVE">Adaptive</option>
                        </select>
                    </div>

                    {selectionMode === 'ADAPTIVE' && (
                        <div>
                            <label
                                htmlFor="exam-question-count"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Adaptive Question Count *
                            </label>
                            <input
                                id="exam-question-count"
                                type="number"
                                min="1"
                                step="1"
                                required
                                value={adaptiveQuestionCount}
                                onChange={(event) =>
                                    setAdaptiveQuestionCount(event.target.value)
                                }
                                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                            />
                        </div>
                    )}

                    <div className="rounded-xl bg-blue-50 p-4">
                        <div className="flex items-start gap-3">
                            <CalendarDays
                                size={19}
                                className="mt-0.5 shrink-0 text-blue-600"
                            />
                            <p className="text-sm text-blue-800">
                                {isEditing
                                    ? 'Changes to this draft will be saved. Question allocation and scheduling are managed separately.'
                                    : 'Your examination will be saved as a draft. Question allocation and scheduling can be configured afterward.'}
                            </p>
                        </div>
                    </div>
                </form>

                <div className="flex justify-end gap-3 border-t border-slate-100 px-6 py-4">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={submitting}
                        className="rounded-xl border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        Cancel
                    </button>

                    <button
                        type="submit"
                        form="exam-form"
                        disabled={submitting}
                        className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        {submitting && (
                            <LoaderCircle size={17} className="animate-spin" />
                        )}
                        {submitting
                            ? isEditing
                                ? 'Saving...'
                                : 'Creating...'
                            : isEditing
                                ? 'Save Changes'
                                : 'Create Draft'}
                    </button>
                </div>
            </div>
        </div>
    )
}

export default CreateExamModal
