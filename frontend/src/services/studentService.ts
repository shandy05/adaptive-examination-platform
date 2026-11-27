
import api from './api'

/*
 * Student summary returned by the backend.
 */
export interface StudentSummaryResponse {
    id: number
    fullName: string
    email: string
}

/*
 * Teacher-facing student management service.
 */
const studentService = {

    /*
     * Retrieve enabled student accounts.
     *
     * Backend endpoint:
     * GET /api/users/students
     */
    async getEnabledStudents(): Promise<StudentSummaryResponse[]> {
        const response = await api.get<StudentSummaryResponse[]>(
            '/users/students',
        )

        return response.data
    },
}

export default studentService
