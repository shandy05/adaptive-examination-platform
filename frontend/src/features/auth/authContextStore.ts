
import { createContext } from 'react'

import type { AuthUser } from '../../utils/authStorage'

import type {
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
} from '../../types/auth'

export interface AuthContextType {
    user: AuthUser | null
    isAuthenticated: boolean
    login: (credentials: LoginRequest) => Promise<LoginResponse>
    register: (details: RegisterRequest) => Promise<RegisterResponse>
    logout: () => void
}

export const AuthContext = createContext<
    AuthContextType | undefined
>(undefined)
