
import api from './api'
import type {
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
} from '../types/auth'

const authService = {
    async login(credentials: LoginRequest): Promise<LoginResponse> {
        const response = await api.post<LoginResponse>(
            '/auth/login',
            credentials,
        )

        return response.data
    },

    async register(
        details: RegisterRequest,
    ): Promise<RegisterResponse> {
        const response = await api.post<RegisterResponse>(
            '/auth/register',
            details,
        )

        return response.data
    },
}

export default authService
