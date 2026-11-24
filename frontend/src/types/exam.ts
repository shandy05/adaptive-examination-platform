
export type ExamStatus =
    | 'DRAFT'
    | 'SCHEDULED'
    | 'LIVE'
    | 'COMPLETED'
    | 'CANCELLED'

export type QuestionSelectionMode = 'FIXED' | 'ADAPTIVE'

export interface ExamResponse {
    id: number
    title: string
    description: string
    subject: string
    durationMinutes: number
    totalMarks: number
    startTime: string | null
    endTime: string | null
    status: ExamStatus
    selectionMode: QuestionSelectionMode
    adaptiveQuestionCount: number | null
    createdBy: string
    createdAt: string
    updatedAt: string
}
