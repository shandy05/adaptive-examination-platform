
import type { LoginResponse } from '../types/auth'

const TOKEN_KEY = 'examsphere_token'
const USER_KEY = 'examsphere_user'

export type AuthUser = Pick<
    LoginResponse,
    'id' | 'fullName' | 'email' | 'role'
>

const authStorage = {
    saveAuth(data: LoginResponse): void {
        const user: AuthUser = {
            id: data.id,
            fullName: data.fullName,
            email: data.email,
            role: data.role,
        }

        localStorage.setItem(TOKEN_KEY, data.accessToken)
        localStorage.setItem(USER_KEY, JSON.stringify(user))
    },

    getToken(): string | null {
        return localStorage.getItem(TOKEN_KEY)
    },

    getUser(): AuthUser | null {
        const storedUser = localStorage.getItem(USER_KEY)

        if (!storedUser) {
            return null
        }

        try {
            return JSON.parse(storedUser) as AuthUser
        } catch {
            this.clearAuth()
            return null
        }
    },

    clearAuth(): void {
        localStorage.removeItem(TOKEN_KEY)
        localStorage.removeItem(USER_KEY)
    },

    isAuthenticated(): boolean {
        return this.getToken() !== null
    },
}

export default authStorage
