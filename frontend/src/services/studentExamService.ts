
import api from './api'

export type StudentExamStatus =
  | 'DRAFT'
  | 'SCHEDULED'
  | 'LIVE'
  | 'COMPLETED'
  | 'CANCELLED'

export type StudentAttemptStatus =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'EXPIRED'

export type QuestionDifficulty =
  | 'EASY'
  | 'MEDIUM'
  | 'HARD'

export type QuestionSelectionMode =
  | 'FIXED'
  | 'ADAPTIVE'

// Examination assignments

export interface StudentExamAssignment {
  assignmentId: number

  examId: number
  examTitle: string
  examSubject: string
  examStatus: StudentExamStatus

  startTime: string
  endTime: string
  durationMinutes: number
  totalMarks: number

  studentId: number
  studentName: string
  studentEmail: string

  assignedById: number
  assignedByName: string
  assignedAt: string

  active: boolean
}

// Question options

export interface StudentQuestionOption {
  optionId: number
  optionText: string
}

// Examination questions

export interface StudentAttemptQuestion {
  questionId: number
  questionOrder: number
  questionText: string

  subject: string
  topic: string

  difficulty: QuestionDifficulty
  type: string
  marks: number

  options: StudentQuestionOption[]

  selectedOptionId: number | null
}

// Examination attempt

export interface StudentAttemptResponse {
  attemptId: number

  examId: number
  examTitle: string

  startedAt: string
  deadlineAt: string

  status: StudentAttemptStatus

  questions: StudentAttemptQuestion[]

  selectionMode: QuestionSelectionMode
  adaptiveQuestionCount: number | null
}

// NEW: Student attempt tracking summary

export interface StudentAttemptSummary {
  attemptId: number

  examId: number
  examTitle: string

  selectionMode: QuestionSelectionMode
  status: StudentAttemptStatus

  startedAt: string
  deadlineAt: string
  submittedAt: string | null

  questionsLoaded: number
  answersSaved: number

  resumable: boolean
}

// Save answer

export interface SaveStudentAnswerRequest {
  questionId: number
  selectedOptionId: number
}

export interface SaveStudentAnswerResponse {
  attemptId: number
  questionId: number
  selectedOptionId: number
  message: string
}

// Examination result

export interface StudentAttemptResult {
  attemptId: number

  examId: number
  examTitle: string

  status: StudentAttemptStatus

  score: number
  totalMarks: number
  percentage: number

  startedAt: string
  submittedAt: string | null

  message: string
}

// Student examination API

const studentExamService = {

  // Retrieve assigned examinations.
  async getMyAssignments():
    Promise<StudentExamAssignment[]> {

    const response = await api.get<
      StudentExamAssignment[]
    >('/student/assignments')

    return response.data
  },

  // NEW: Retrieve all attempts belonging to
  // the currently authenticated student.
  async getMyAttempts():
    Promise<StudentAttemptSummary[]> {

    const response = await api.get<
      StudentAttemptSummary[]
    >('/student/attempts')

    return response.data
  },

  // Start or resume an examination.
  async startAttempt(
    examId: number,
  ): Promise<StudentAttemptResponse> {

    const response = await api.post<
      StudentAttemptResponse
    >(`/student/exams/${examId}/attempts`)

    return response.data
  },

  // Retrieve one examination attempt.
  async getAttempt(
    attemptId: number,
  ): Promise<StudentAttemptResponse> {

    const response = await api.get<
      StudentAttemptResponse
    >(`/student/attempts/${attemptId}`)

    return response.data
  },

  // Retrieve the result of one completed attempt.
  async getResult(
    attemptId: number,
  ): Promise<StudentAttemptResult> {

    const response = await api.get<
      StudentAttemptResult
    >(`/student/attempts/${attemptId}/result`)

    return response.data
  },

  // Retrieve all completed examination results.
  async getMyResults():
    Promise<StudentAttemptResult[]> {

    const response = await api.get<
      StudentAttemptResult[]
    >('/student/results')

    return response.data
  },

  // Save or update an answer.
  async saveAnswer(
    attemptId: number,
    request: SaveStudentAnswerRequest,
  ): Promise<SaveStudentAnswerResponse> {

    const response = await api.post<
      SaveStudentAnswerResponse
    >(
      `/student/attempts/${attemptId}/answers`,
      request,
    )

    return response.data
  },

  // Request the next ADAPTIVE question.
  async getNextQuestion(
    attemptId: number,
  ): Promise<StudentAttemptQuestion | null> {

    const response = await api.post<
      StudentAttemptQuestion
    >(
      `/student/attempts/${attemptId}/next-question`,
    )

    if (response.status === 204) {
      return null
    }

    return response.data
  },

  // Submit an examination.
  async submitAttempt(
    attemptId: number,
  ): Promise<StudentAttemptResult> {

    const response = await api.post<
      StudentAttemptResult
    >(
      `/student/attempts/${attemptId}/submit`,
    )

    return response.data
  },
}

export default studentExamService
