
import axios from 'axios'
import api from './api'

export interface AdminProfile {
  id: number
  fullName: string
  email: string
  role: 'ADMIN'
  enabled: boolean
}

export interface UpdateAdminProfileRequest {
  fullName: string
  email: string
}

export interface ChangeAdminPasswordRequest {
  currentPassword: string
  newPassword: string
}

const adminAccountService = {
  async getProfile(): Promise<AdminProfile> {
    const response = await api.get<AdminProfile>(
      '/admin/account/me'
    )

    return response.data
  },

  async updateProfile(
    data: UpdateAdminProfileRequest
  ): Promise<AdminProfile> {
    const response = await api.put<AdminProfile>(
      '/admin/account/profile',
      data
    )

    return response.data
  },

  async changePassword(
    data: ChangeAdminPasswordRequest
  ): Promise<void> {
    await api.put(
      '/admin/account/password',
      data
    )
  },
}

export function getAdminAccountError(
  error: unknown,
  fallback: string
): string {
  if (!axios.isAxiosError(error)) {
    return fallback
  }

  const status = error.response?.status

  if (status === 401) {
    return 'Your session is invalid or expired. Please sign in again.'
  }

  if (status === 403) {
    return 'You do not have permission to perform this action.'
  }

  if (status === 409) {
    return 'This email address is already registered.'
  }

  const data = error.response?.data as
    | { message?: unknown }
    | undefined

  if (typeof data?.message === 'string' && data.message) {
    return data.message
  }

  return fallback
}

export default adminAccountService
