
import api from './api'

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD'

export type QuestionType = 'MCQ'

export interface QuestionOptionRequest {
    optionText: string
    correct: boolean
}

export interface QuestionRequest {
    questionText: string
    subject: string
    topic: string
    difficulty: QuestionDifficulty
    type: QuestionType
    marks: number
    options: QuestionOptionRequest[]
}

export interface QuestionOptionResponse {
    id: number
    optionText: string
    correct: boolean
}

export interface QuestionResponse {
    id: number
    questionText: string
    subject: string
    topic: string
    difficulty: QuestionDifficulty
    type: QuestionType
    marks: number
    active: boolean
    createdBy: string
    createdAt: string
    options: QuestionOptionResponse[]
}

export interface QuestionSearchParams {
    subject?: string
    topic?: string
    difficulty?: QuestionDifficulty
    active?: boolean
    page?: number
    size?: number
    sortBy?: 'id' | 'createdAt' | 'subject' | 'difficulty' | 'marks'
    direction?: 'asc' | 'desc'
}

export interface QuestionPage {
    content: QuestionResponse[]
    totalElements: number
    totalPages: number
    number: number
    size: number
    first: boolean
    last: boolean
    empty: boolean
}

const questionService = {
    async getAllQuestions(): Promise<QuestionResponse[]> {
        const response = await api.get<QuestionResponse[]>(
            '/questions',
        )

        return response.data
    },

    async searchQuestions(
        params: QuestionSearchParams = {},
    ): Promise<QuestionPage> {
        const response = await api.get<QuestionPage>(
            '/questions/search',
            { params },
        )

        return response.data
    },

    async getQuestionById(
        questionId: number,
    ): Promise<QuestionResponse> {
        const response = await api.get<QuestionResponse>(
            `/questions/${questionId}`,
        )

        return response.data
    },

    async createQuestion(
        request: QuestionRequest,
    ): Promise<QuestionResponse> {
        const response = await api.post<QuestionResponse>(
            '/questions',
            request,
        )

        return response.data
    },

    async updateQuestion(
        questionId: number,
        request: QuestionRequest,
    ): Promise<QuestionResponse> {
        const response = await api.put<QuestionResponse>(
            `/questions/${questionId}`,
            request,
        )

        return response.data
    },

    async deactivateQuestion(
        questionId: number,
    ): Promise<{ message: string }> {
        const response = await api.delete<{ message: string }>(
            `/questions/${questionId}`,
        )

        return response.data
    },
}

export default questionService
