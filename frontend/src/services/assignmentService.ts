
import api from './api'

export interface ExamAssignmentRequest {
    studentId: number
}

export interface ExamAssignmentResponse {
    assignmentId: number
    examId: number
    examTitle: string
    studentId: number
    studentName: string
    studentEmail: string
    assignedById: number
    assignedByName: string
    assignedAt: string
    active: boolean
}

const assignmentService = {
    async getExamAssignments(
        examId: number,
    ): Promise<ExamAssignmentResponse[]> {
        const response = await api.get<ExamAssignmentResponse[]>(
            `/exams/${examId}/assignments`,
        )

        return response.data
    },

    async assignStudent(
        examId: number,
        studentId: number,
    ): Promise<ExamAssignmentResponse> {
        const request: ExamAssignmentRequest = {
            studentId,
        }

        const response = await api.post<ExamAssignmentResponse>(
            `/exams/${examId}/assignments`,
            request,
        )

        return response.data
    },

    async revokeAssignment(
        examId: number,
        assignmentId: number,
    ): Promise<ExamAssignmentResponse> {
        const response = await api.delete<ExamAssignmentResponse>(
            `/exams/${examId}/assignments/${assignmentId}`,
        )

        return response.data
    },
}

export default assignmentService
