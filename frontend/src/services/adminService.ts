
import api from './api'
import type {
    AdminDashboardStats,
    UserManagementResponse,
} from '../types/admin'
import type { ExamResponse } from '../types/exam'

const adminService = {
    async getDashboardStats(): Promise<AdminDashboardStats> {
        const response = await api.get<AdminDashboardStats>(
            '/admin/dashboard/stats',
        )

        return response.data
    },

    async getUsers(): Promise<UserManagementResponse[]> {
        const response = await api.get<UserManagementResponse[]>('/users')

        return response.data
    },

    async getExams(): Promise<ExamResponse[]> {
        const response = await api.get<ExamResponse[]>('/exams')

        return response.data
    },
}

export default adminService
