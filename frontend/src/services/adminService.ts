
import axios from 'axios'
import api from './api'

import type {
    AdminDashboardStats,
    UserManagementResponse,
} from '../types/admin'

import type { ExamResponse } from '../types/exam'

type UserRole = UserManagementResponse['role']

const adminService = {
    async getDashboardStats(): Promise<AdminDashboardStats> {
        const response = await api.get<AdminDashboardStats>(
            '/admin/dashboard/stats'
        )

        return response.data
    },

    async getUsers(): Promise<UserManagementResponse[]> {
        const response = await api.get<UserManagementResponse[]>(
            '/users'
        )

        return response.data
    },

    async getExams(): Promise<ExamResponse[]> {
        const response = await api.get<ExamResponse[]>(
            '/exams'
        )

        return response.data
    },

    async updateUserRole(
        userId: number,
        role: UserRole
    ): Promise<UserManagementResponse> {
        const response = await api.patch<UserManagementResponse>(
            `/admin/users/${userId}/role`,
            { role }
        )

        return response.data
    },

    async updateUserStatus(
        userId: number,
        enabled: boolean
    ): Promise<UserManagementResponse> {
        const response = await api.patch<UserManagementResponse>(
            `/admin/users/${userId}/status`,
            { enabled }
        )

        return response.data
    },
}

export function getUserManagementError(
    error: unknown
): string {
    if (!axios.isAxiosError(error)) {
        return 'An unexpected error occurred.'
    }

    const status = error.response?.status

    if (status === 401) {
        return 'Your session has expired. Please sign in again.'
    }

    if (status === 403) {
        return 'You do not have permission to modify this account.'
    }

    if (status === 404) {
        return 'The selected user no longer exists.'
    }

    if (status === 409) {
        return 'This change conflicts with an account protection rule.'
    }

    const data = error.response?.data as
        | {
            message?: unknown
            detail?: unknown
        }
        | undefined

    if (
        typeof data?.message === 'string' &&
        data.message.trim()
    ) {
        return data.message
    }

    if (
        typeof data?.detail === 'string' &&
        data.detail.trim()
    ) {
        return data.detail
    }

    return 'Unable to save user changes. Please try again.'
}

export default adminService
