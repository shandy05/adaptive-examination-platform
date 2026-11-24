
import api from './api'
import type {
    ExamResponse,
    QuestionSelectionMode,
} from '../types/exam'

export interface CreateExamRequest {
    title: string
    description: string
    subject: string
    durationMinutes: number
    totalMarks: number
    startTime: string
    endTime: string
    selectionMode: QuestionSelectionMode
    adaptiveQuestionCount: number | null
}

export type UpdateExamRequest = CreateExamRequest

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD'

export interface ExamQuestionRuleRequest {
    difficulty: QuestionDifficulty
    questionCount: number
}

export interface ExamQuestionRuleResponse {
    id: number
    examId: number
    difficulty: QuestionDifficulty
    questionCount: number
}

const teacherService = {
    async getMyExams(): Promise<ExamResponse[]> {
        const response = await api.get<ExamResponse[]>(
            '/exams/my',
        )

        return response.data
    },

    async createExam(
        request: CreateExamRequest,
    ): Promise<ExamResponse> {
        const response = await api.post<ExamResponse>(
            '/exams',
            request,
        )

        return response.data
    },

    async updateExam(
        examId: number,
        request: UpdateExamRequest,
    ): Promise<ExamResponse> {
        const response = await api.put<ExamResponse>(
            `/exams/${examId}`,
            request,
        )

        return response.data
    },

    async getExamQuestionRules(
        examId: number,
    ): Promise<ExamQuestionRuleResponse[]> {
        const response = await api.get<ExamQuestionRuleResponse[]>(
            `/exams/${examId}/question-rules`,
        )

        return response.data
    },

    async saveExamQuestionRules(
        examId: number,
        rules: ExamQuestionRuleRequest[],
    ): Promise<ExamQuestionRuleResponse[]> {
        const response = await api.post<ExamQuestionRuleResponse[]>(
            `/exams/${examId}/question-rules`,
            rules,
        )

        return response.data
    },

    async scheduleExam(
        examId: number,
    ): Promise<ExamResponse> {
        const response = await api.post<ExamResponse>(
            `/exams/${examId}/schedule`,
        )

        return response.data
    },
}

export default teacherService
