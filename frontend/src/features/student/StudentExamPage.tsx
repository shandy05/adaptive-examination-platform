
import { useEffect, useState } from 'react'
import axios from 'axios'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock3,
  Loader2,
  Save,
  Send,
  Sparkles,
} from 'lucide-react'

import studentExamService, {
  type StudentAttemptQuestion,
  type StudentAttemptResponse,
  type StudentAttemptResult,
} from '../../services/studentExamService'

type AnswerMap = Record<number, number>

function getRemainingSeconds(deadlineAt: string): number {
  const deadline = new Date(deadlineAt).getTime()

  if (Number.isNaN(deadline)) {
    return 0
  }

  return Math.max(
    0,
    Math.ceil((deadline - Date.now()) / 1000),
  )
}

function formatRemainingTime(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const seconds = safeSeconds % 60

  return [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}

function formatDateTime(
  value: string | null | undefined,
): string {
  if (!value) {
    return '—'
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

function getApiErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (axios.isAxiosError(error)) {
    const responseData: unknown = error.response?.data

    if (
      typeof responseData === 'string' &&
      responseData.trim()
    ) {
      return responseData
    }

    if (
      responseData &&
      typeof responseData === 'object'
    ) {
      const message =
        'message' in responseData
          ? responseData.message
          : undefined

      if (
        typeof message === 'string' &&
        message.trim()
      ) {
        return message
      }
    }
  }

  if (
    error instanceof Error &&
    error.message.trim()
  ) {
    return error.message
  }

  return fallback
}

function getPersistedAnswers(
  questions: StudentAttemptQuestion[],
): AnswerMap {
  const answers: AnswerMap = {}

  for (const question of questions) {
    if (question.selectedOptionId != null) {
      answers[question.questionId] =
        question.selectedOptionId
    }
  }

  return answers
}

function StudentExamPage() {
  const { attemptId } =
    useParams<{ attemptId: string }>()

  const navigate = useNavigate()

  const parsedAttemptId = Number(attemptId)

  const validAttemptId =
    Number.isSafeInteger(parsedAttemptId) &&
    parsedAttemptId > 0

  const [attempt, setAttempt] =
    useState<StudentAttemptResponse | null>(null)

  const [result, setResult] =
    useState<StudentAttemptResult | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedAnswers, setSelectedAnswers] =
    useState<AnswerMap>({})

  const [savedAnswers, setSavedAnswers] =
    useState<AnswerMap>({})

  const [currentIndex, setCurrentIndex] = useState(0)

  const [remainingSeconds, setRemainingSeconds] =
    useState<number | null>(null)

  const [savingQuestionId, setSavingQuestionId] =
    useState<number | null>(null)

  const [loadingNext, setLoadingNext] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [adaptiveComplete, setAdaptiveComplete] =
    useState(false)

  /*
   * Load the existing attempt.
   *
   * Submitted or expired attempts load their result.
   * Active attempts restore saved answers.
   */
  useEffect(() => {
    let active = true

    const loadAttempt = async () => {
      try {
        const data =
          await studentExamService.getAttempt(
            parsedAttemptId,
          )

        if (!active) {
          return
        }

        const sortedQuestions = [...data.questions].sort(
          (a, b) => a.questionOrder - b.questionOrder,
        )

        const restoredAnswers =
          getPersistedAnswers(sortedQuestions)

        if (
          data.status === 'SUBMITTED' ||
          data.status === 'EXPIRED'
        ) {
          const completedResult =
            await studentExamService.getResult(
              parsedAttemptId,
            )

          if (!active) {
            return
          }

          setSelectedAnswers(restoredAnswers)
          setSavedAnswers({ ...restoredAnswers })

          setAttempt({
            ...data,
            questions: sortedQuestions,
          })

          setResult(completedResult)

          return
        }

        setSelectedAnswers(restoredAnswers)
        setSavedAnswers({ ...restoredAnswers })

        setAttempt({
          ...data,
          questions: sortedQuestions,
        })

        setResult(null)
        setAdaptiveComplete(false)
        setError('')

        if (data.selectionMode === 'ADAPTIVE') {
          setCurrentIndex(
            Math.max(0, sortedQuestions.length - 1),
          )
        } else {
          const firstUnansweredIndex =
            sortedQuestions.findIndex(
              (question) =>
                restoredAnswers[question.questionId] ===
                undefined,
            )

          setCurrentIndex(
            firstUnansweredIndex >= 0
              ? firstUnansweredIndex
              : 0,
          )
        }

        setRemainingSeconds(
          getRemainingSeconds(data.deadlineAt),
        )
      } catch (requestError) {
        if (active) {
          setAttempt(null)

          setError(
            getApiErrorMessage(
              requestError,
              'Unable to load this examination or its result.',
            ),
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    if (validAttemptId) {
      void loadAttempt()
    }

    return () => {
      active = false
    }
  }, [parsedAttemptId, validAttemptId])

  /*
   * Countdown timer.
   */
  const deadlineAt = attempt?.deadlineAt
  const attemptStatus = attempt?.status

  useEffect(() => {
    if (
      !deadlineAt ||
      attemptStatus !== 'IN_PROGRESS' ||
      result
    ) {
      return
    }

    const updateTimer = () => {
      setRemainingSeconds(
        getRemainingSeconds(deadlineAt),
      )
    }

    updateTimer()

    const intervalId = window.setInterval(
      updateTimer,
      1000,
    )

    return () => {
      window.clearInterval(intervalId)
    }
  }, [deadlineAt, attemptStatus, result])

  /*
   * Automatically load the final result when
   * the countdown reaches zero.
   *
   * The backend scheduler finalizes overdue attempts
   * every 30 seconds.
   *
   * Poll until the backend confirms SUBMITTED or EXPIRED.
   */
  const timeExpired =
    remainingSeconds !== null &&
    remainingSeconds <= 0

  useEffect(() => {
    if (
      !validAttemptId ||
      !timeExpired ||
      attemptStatus !== 'IN_PROGRESS' ||
      result !== null ||
      submitting
    ) {
      return
    }

    let active = true
    let retryTimer: number | undefined

    const checkFinalization = async () => {
      try {
        const latestAttempt =
          await studentExamService.getAttempt(
            parsedAttemptId,
          )

        if (!active) {
          return
        }

        if (
          latestAttempt.status === 'SUBMITTED' ||
          latestAttempt.status === 'EXPIRED'
        ) {
          const completedResult =
            await studentExamService.getResult(
              parsedAttemptId,
            )

          if (!active) {
            return
          }

          const sortedQuestions = [
            ...latestAttempt.questions,
          ].sort(
            (a, b) =>
              a.questionOrder - b.questionOrder,
          )

          const persistedAnswers =
            getPersistedAnswers(sortedQuestions)

          setAttempt({
            ...latestAttempt,
            questions: sortedQuestions,
          })

          setSelectedAnswers(persistedAnswers)
          setSavedAnswers({ ...persistedAnswers })
          setResult(completedResult)
          setError('')

          return
        }

        setError('')
      } catch (requestError) {
        if (!active) {
          return
        }

        setError(
          getApiErrorMessage(
            requestError,
            'Unable to confirm examination expiration. Retrying automatically.',
          ),
        )
      }

      if (active) {
        retryTimer = window.setTimeout(() => {
          void checkFinalization()
        }, 3000)
      }
    }

    void checkFinalization()

    return () => {
      active = false

      if (retryTimer !== undefined) {
        window.clearTimeout(retryTimer)
      }
    }
  }, [
    attemptStatus,
    parsedAttemptId,
    result,
    submitting,
    timeExpired,
    validAttemptId,
  ])

  /*
   * Examination state.
   */
  const questions = attempt?.questions ?? []

  const currentQuestion = questions[currentIndex]

  const isAdaptive =
    attempt?.selectionMode === 'ADAPTIVE'

  const adaptiveTarget = isAdaptive
    ? attempt?.adaptiveQuestionCount ?? null
    : null

  const totalQuestionCount = isAdaptive
    ? adaptiveTarget ?? questions.length
    : questions.length

  const selectedOptionId = currentQuestion
    ? selectedAnswers[currentQuestion.questionId]
    : undefined

  const currentAnswerSaved =
    currentQuestion !== undefined &&
    selectedOptionId !== undefined &&
    savedAnswers[currentQuestion.questionId] ===
    selectedOptionId

  const savedCount = questions.filter(
    (question) =>
      savedAnswers[question.questionId] !== undefined,
  ).length

  const attemptActive =
    attempt?.status === 'IN_PROGRESS'

  const canSave =
    attemptActive &&
    !timeExpired &&
    !submitting &&
    !loadingNext

  const isLastLoadedQuestion =
    currentIndex === questions.length - 1

  const hasMoreAdaptiveQuestions =
    isAdaptive &&
    !adaptiveComplete &&
    (adaptiveTarget === null ||
      questions.length < adaptiveTarget)

  /*
   * Select an MCQ option.
   */
  const handleSelectOption = (
    questionId: number,
    optionId: number,
  ) => {
    if (
      !canSave ||
      savingQuestionId !== null
    ) {
      return
    }

    setSelectedAnswers((previous) => ({
      ...previous,
      [questionId]: optionId,
    }))

    setError('')
  }

  /*
   * Save the selected answer to the backend.
   */
  const handleSaveAnswer = async () => {
    if (
      !attempt ||
      !currentQuestion ||
      selectedOptionId === undefined ||
      !canSave ||
      savingQuestionId !== null
    ) {
      return
    }

    const questionId = currentQuestion.questionId
    const optionId = selectedOptionId

    setError('')
    setSavingQuestionId(questionId)

    try {
      const response =
        await studentExamService.saveAnswer(
          attempt.attemptId,
          {
            questionId,
            selectedOptionId: optionId,
          },
        )

      setSavedAnswers((previous) => ({
        ...previous,
        [questionId]: response.selectedOptionId,
      }))
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Unable to save your answer. Please try again.',
        ),
      )
    } finally {
      setSavingQuestionId(null)
    }
  }

  /*
   * Request the next adaptive question.
   */
  const handleNextAdaptiveQuestion = async () => {
    if (
      !attempt ||
      !currentQuestion ||
      !isAdaptive ||
      !isLastLoadedQuestion ||
      !hasMoreAdaptiveQuestions ||
      !attemptActive ||
      timeExpired ||
      savingQuestionId !== null ||
      loadingNext ||
      submitting
    ) {
      return
    }

    if (!currentAnswerSaved) {
      setError(
        'Select and save the current answer before requesting the next adaptive question.',
      )

      return
    }

    setError('')
    setLoadingNext(true)

    try {
      const nextQuestion =
        await studentExamService.getNextQuestion(
          attempt.attemptId,
        )

      if (nextQuestion === null) {
        setAdaptiveComplete(true)
        return
      }

      const alreadyLoaded = questions.some(
        (question) =>
          question.questionId === nextQuestion.questionId,
      )

      if (alreadyLoaded) {
        setError(
          'This question is already loaded. Refresh the examination to synchronize your attempt.',
        )

        return
      }

      const updatedQuestions = [
        ...questions,
        nextQuestion,
      ].sort(
        (a, b) =>
          a.questionOrder - b.questionOrder,
      )

      setAttempt({
        ...attempt,
        questions: updatedQuestions,
      })

      setCurrentIndex(
        updatedQuestions.findIndex(
          (question) =>
            question.questionId === nextQuestion.questionId,
        ),
      )
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Unable to load the next adaptive question.',
        ),
      )
    } finally {
      setLoadingNext(false)
    }
  }

  /*
   * Navigate to the next question.
   */
  const handleNext = () => {
    if (!attempt || !currentQuestion) {
      return
    }

    if (!isLastLoadedQuestion) {
      setCurrentIndex((previous) => previous + 1)
      setError('')
      return
    }

    if (hasMoreAdaptiveQuestions) {
      void handleNextAdaptiveQuestion()
    }
  }

  /*
   * Submit the examination.
   */
  const handleSubmit = async () => {
    if (
      !attempt ||
      !attemptActive ||
      timeExpired ||
      submitting ||
      savingQuestionId !== null ||
      loadingNext
    ) {
      return
    }

    const unsavedSelectionExists = Object.entries(
      selectedAnswers,
    ).some(
      ([questionId, optionId]) =>
        savedAnswers[Number(questionId)] !== optionId,
    )

    if (unsavedSelectionExists) {
      setError(
        'You have an unsaved answer. Save it before submitting your examination.',
      )

      return
    }

    const incompleteAdaptive =
      isAdaptive &&
      adaptiveTarget !== null &&
      questions.length < adaptiveTarget

    const message = incompleteAdaptive
      ? `Only ${questions.length} of ${adaptiveTarget} adaptive questions have been delivered. Submit the examination early?`
      : 'Submit your examination? You will not be able to change your answers afterward.'

    if (!window.confirm(message)) {
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const submissionResult =
        await studentExamService.submitAttempt(
          attempt.attemptId,
        )

      setResult(submissionResult)

      setAttempt((previous) =>
        previous
          ? {
            ...previous,
            status: submissionResult.status,
          }
          : previous,
      )
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Unable to submit your examination.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  /*
   * Invalid attempt ID.
   */
  if (!validAttemptId) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <AlertCircle
            size={36}
            className="mx-auto text-red-500"
          />

          <h1 className="mt-4 text-xl font-bold">
            Invalid Examination Attempt
          </h1>

          <p className="mt-3 text-sm text-slate-600">
            The attempt ID is invalid.
          </p>

          <button
            type="button"
            onClick={() => navigate('/student')}
            className="mt-6 rounded-xl bg-blue-600 px-5 py-3 text-white"
          >
            Return to Dashboard
          </button>
        </div>
      </main>
    )
  }

  /*
   * Loading screen.
   */
  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50">
        <div
          role="status"
          className="flex items-center gap-3 text-slate-600"
        >
          <Loader2
            size={24}
            className="animate-spin"
          />

          Loading examination...
        </div>
      </main>
    )
  }

  /*
   * Error screen.
   */
  if (!attempt) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm">
          <AlertCircle
            size={36}
            className="mx-auto text-red-500"
          />

          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Examination Unavailable
          </h1>

          <p className="mt-3 text-sm text-slate-600">
            {error ||
              'The examination could not be loaded.'}
          </p>

          <button
            type="button"
            onClick={() => navigate('/student')}
            className="mt-6 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Return to Dashboard
          </button>
        </div>
      </main>
    )
  }

  /*
   * Completed examination result screen.
   */
  if (result) {
    const isExpired =
      result.status === 'EXPIRED'

    const answeredQuestions =
      attempt.questions.filter(
        (question) =>
          question.selectedOptionId != null ||
          savedAnswers[question.questionId] !== undefined,
      ).length

    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="text-center">
            {isExpired ? (
              <Clock3
                size={52}
                className="mx-auto text-amber-600"
              />
            ) : (
              <CheckCircle2
                size={52}
                className="mx-auto text-emerald-600"
              />
            )}

            <h1 className="mt-5 text-2xl font-bold text-slate-900">
              {isExpired
                ? 'Examination Time Expired'
                : 'Examination Completed'}
            </h1>

            <p className="mt-3 text-sm text-slate-500">
              {result.examTitle}
            </p>

            <span
              className={`mt-4 inline-flex rounded-full px-4 py-1.5 text-xs font-semibold ${isExpired
                  ? 'bg-amber-100 text-amber-700'
                  : 'bg-emerald-100 text-emerald-700'
                }`}
            >
              {result.status}
            </span>
          </div>

          <div className="mt-7 rounded-2xl bg-blue-50 p-7 text-center">
            <p className="text-sm font-medium text-blue-700">
              Final Score
            </p>

            <p className="mt-3 text-4xl font-bold text-blue-900">
              {result.score} / {result.totalMarks}
            </p>

            <p className="mt-3 text-xl font-semibold text-blue-700">
              {result.percentage.toFixed(2)}%
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4">
            {[
              [
                'Questions Delivered',
                attempt.questions.length,
              ],
              [
                'Answers Saved',
                answeredQuestions,
              ],
              [
                'Examination Mode',
                attempt.selectionMode,
              ],
              [
                'Attempt ID',
                `#${result.attemptId}`,
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 p-4"
              >
                <p className="text-xs text-slate-500">
                  {label}
                </p>

                <p className="mt-2 text-xl font-bold text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-6 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">
                Started At
              </span>

              <span className="font-medium">
                {formatDateTime(result.startedAt)}
              </span>
            </div>

            <div className="flex justify-between gap-2">
              <span className="text-slate-500">
                Submitted At
              </span>

              <span className="font-medium">
                {formatDateTime(result.submittedAt)}
              </span>
            </div>
          </div>

          <p className="mt-6 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600">
            {result.message}
          </p>

          <p className="mt-4 text-center text-xs text-slate-500">
            This attempt is complete. Your answers and
            final score cannot be changed.
          </p>

          <button
            type="button"
            onClick={() => navigate('/student')}
            className="mt-7 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
          >
            Back to Student Dashboard
          </button>
        </div>
      </main>
    )
  }

  /*
   * Active examination interface.
   */
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
              ExamSphere Student Examination
            </p>

            <h1 className="mt-1 text-xl font-bold text-slate-900">
              {attempt.examTitle}
            </h1>

            <p className="mt-1 text-xs text-slate-500">
              Attempt #{attempt.attemptId}
            </p>

            <span
              className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${isAdaptive
                  ? 'bg-violet-100 text-violet-700'
                  : 'bg-blue-100 text-blue-700'
                }`}
            >
              {isAdaptive ? (
                <Sparkles size={14} />
              ) : (
                <BookOpen size={14} />
              )}

              {isAdaptive
                ? 'ADAPTIVE Examination'
                : 'FIXED Examination'}
            </span>
          </div>

          <div
            className={`flex items-center gap-3 rounded-xl px-5 py-3 ${timeExpired
                ? 'bg-red-50 text-red-700'
                : 'bg-blue-50 text-blue-700'
              }`}
          >
            <Clock3 size={22} />

            <div>
              <p className="text-xs font-medium">
                Time Remaining
              </p>

              <p className="font-mono text-xl font-bold tabular-nums">
                {remainingSeconds === null
                  ? '--:--:--'
                  : formatRemainingTime(remainingSeconds)}
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 p-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            {isAdaptive ? (
              <Sparkles
                size={20}
                className="text-violet-600"
              />
            ) : (
              <BookOpen
                size={20}
                className="text-blue-600"
              />
            )}

            <h2 className="font-semibold text-slate-900">
              Questions
            </h2>
          </div>

          <p className="mt-3 text-sm text-slate-500">
            {questions.length}
            {isAdaptive && adaptiveTarget !== null
              ? ` of ${adaptiveTarget}`
              : ''}{' '}
            questions loaded
          </p>

          <p className="mt-1 text-xs font-medium text-emerald-700">
            {savedCount} of {questions.length} answers saved
          </p>

          <div className="mt-5 grid grid-cols-5 gap-2">
            {questions.map((question, index) => {
              const saved =
                savedAnswers[question.questionId] !==
                undefined

              return (
                <button
                  key={question.questionId}
                  type="button"
                  onClick={() => {
                    setCurrentIndex(index)
                    setError('')
                  }}
                  aria-label={`Question ${question.questionOrder}`}
                  aria-current={
                    index === currentIndex
                      ? 'step'
                      : undefined
                  }
                  className={`rounded-lg border p-3 text-sm font-semibold transition ${index === currentIndex
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : saved
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                >
                  {question.questionOrder}
                </button>
              )
            })}
          </div>

          {isAdaptive && (
            <div className="mt-5 rounded-xl bg-violet-50 p-4 text-xs leading-5 text-violet-800">
              New questions are selected based on your
              previous answers. Save the current answer
              before requesting the next question.
            </div>
          )}

          <p className="mt-5 text-xs leading-5 text-slate-500">
            Saved selections are restored from the
            examination server when you reopen this attempt.
          </p>
        </aside>

        <section className="space-y-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              <AlertCircle
                size={19}
                className="shrink-0"
              />

              {error}
            </div>
          )}

          {timeExpired && attemptActive && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              The examination deadline has passed.
              You can no longer save answers or request
              adaptive questions. Your saved answers are
              being finalized automatically. The final
              result will appear here when ready.
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:p-8">
            {currentQuestion ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                    Question {currentQuestion.questionOrder} of{' '}
                    {totalQuestionCount}
                  </span>

                  <span className="text-sm font-medium text-slate-500">
                    {currentQuestion.marks} marks
                  </span>
                </div>

                <p className="mt-3 text-sm text-slate-500">
                  {currentQuestion.subject}
                  {' · '}
                  {currentQuestion.topic}
                  {' · '}
                  {currentQuestion.difficulty}
                </p>

                <h2 className="mt-6 text-xl font-semibold leading-8 text-slate-900">
                  {currentQuestion.questionText}
                </h2>

                <div className="mt-7 space-y-3">
                  {currentQuestion.options.map(
                    (option, index) => {
                      const selected =
                        selectedOptionId === option.optionId

                      return (
                        <button
                          key={option.optionId}
                          type="button"
                          disabled={
                            !canSave ||
                            savingQuestionId !== null
                          }
                          onClick={() =>
                            handleSelectOption(
                              currentQuestion.questionId,
                              option.optionId,
                            )
                          }
                          aria-pressed={selected}
                          className={`flex w-full items-center gap-4 rounded-xl border p-4 text-left transition disabled:cursor-not-allowed ${selected
                              ? 'border-blue-500 bg-blue-50'
                              : 'border-slate-200 hover:border-blue-200 hover:bg-slate-50'
                            }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold ${selected
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                              }`}
                          >
                            {String.fromCharCode(65 + index)}
                          </span>

                          <span className="text-sm font-medium text-slate-800">
                            {option.optionText}
                          </span>
                        </button>
                      )
                    },
                  )}
                </div>

                <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
                  <div>
                    {currentAnswerSaved && (
                      <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                        <CheckCircle2 size={17} />
                        Answer saved
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSaveAnswer()}
                    disabled={
                      !canSave ||
                      selectedOptionId === undefined ||
                      currentAnswerSaved ||
                      savingQuestionId !== null
                    }
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingQuestionId !== null ? (
                      <Loader2
                        size={18}
                        className="animate-spin"
                      />
                    ) : (
                      <Save size={18} />
                    )}

                    {savingQuestionId !== null
                      ? 'Saving...'
                      : 'Save Answer'}
                  </button>
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-slate-500">
                No examination questions are currently available.
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex((previous) =>
                  Math.max(0, previous - 1),
                )
                setError('')
              }}
              disabled={
                currentIndex === 0 ||
                loadingNext ||
                savingQuestionId !== null
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              <ArrowLeft size={18} />
              Previous
            </button>

            <button
              type="button"
              onClick={handleNext}
              disabled={
                questions.length === 0 ||
                loadingNext ||
                savingQuestionId !== null ||
                submitting ||
                (
                  isLastLoadedQuestion &&
                  (
                    !isAdaptive ||
                    !hasMoreAdaptiveQuestions ||
                    !attemptActive ||
                    timeExpired
                  )
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loadingNext ? (
                <>
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />
                  Loading Question...
                </>
              ) : isAdaptive &&
                isLastLoadedQuestion &&
                hasMoreAdaptiveQuestions ? (
                <>
                  Next Adaptive Question
                  <Sparkles size={18} />
                </>
              ) : isAdaptive &&
                isLastLoadedQuestion ? (
                <>
                  All Questions Loaded
                  <CheckCircle2 size={18} />
                </>
              ) : (
                <>
                  Next
                  <ArrowRight size={18} />
                </>
              )}
            </button>
          </div>

          {isAdaptive &&
            !hasMoreAdaptiveQuestions &&
            attemptActive && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                All adaptive questions have been delivered.
                Save your final answer, then submit
                the examination.
              </div>
            )}

          {attemptActive && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">
                Finish Examination
              </h3>

              <p className="mt-2 text-sm leading-6 text-slate-500">
                {isAdaptive
                  ? 'Complete the adaptive questions and submit when you are finished.'
                  : 'Submit when you are finished answering the examination questions.'}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                Only saved answers are evaluated.
                Submission is final.
              </p>

              <button
                type="button"
                onClick={() => void handleSubmit()}
                disabled={
                  submitting ||
                  timeExpired ||
                  savingQuestionId !== null ||
                  loadingNext
                }
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? (
                  <Loader2
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <Send size={18} />
                )}

                {submitting
                  ? 'Submitting...'
                  : 'Submit Examination'}
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}

export default StudentExamPage
