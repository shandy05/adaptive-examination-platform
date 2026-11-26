
import {
    useState,
    type ReactNode,
} from 'react'

import authService from '../../services/authService'
import authStorage, {
    type AuthUser,
} from '../../utils/authStorage'

import type {
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    RegisterResponse,
} from '../../types/auth'

import {
    AuthContext,
    type AuthContextType,
} from './authContextStore'

interface AuthProviderProps {
    children: ReactNode
}

export function AuthProvider({
    children,
}: AuthProviderProps) {
    const [user, setUser] = useState<AuthUser | null>(() => {
        if (!authStorage.isAuthenticated()) {
            return null
        }

        return authStorage.getUser()
    })

    const login = async (
        credentials: LoginRequest,
    ): Promise<LoginResponse> => {
        const response = await authService.login(credentials)

        authStorage.saveAuth(response)

        setUser({
            id: response.id,
            fullName: response.fullName,
            email: response.email,
            role: response.role,
        })

        return response
    }

    const register = async (
        details: RegisterRequest,
    ): Promise<RegisterResponse> => {
        return authService.register(details)
    }

    const logout = (): void => {
        authStorage.clearAuth()
        setUser(null)
    }

    const value: AuthContextType = {
        user,
        isAuthenticated: Boolean(
            user && authStorage.getToken(),
        ),
        login,
        register,
        logout,
    }

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    )
}
