
import api from './api'

export interface StudentSummaryResponse {
    id: number
    fullName: string
    email: string
}

const studentService = {
    async getEnabledStudents(): Promise<StudentSummaryResponse[]> {
        const response = await api.get<StudentSummaryResponse[]>(
            '/users/students',
        )

        return response.data
    },
}

export default studentService
