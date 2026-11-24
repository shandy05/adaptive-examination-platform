
export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT'

export interface LoginRequest {
    email: string
    password: string
}

export interface RegisterRequest {
    fullName: string
    email: string
    password: string
}

export interface LoginResponse {
    id: number
    fullName: string
    email: string
    role: UserRole
    accessToken: string
    tokenType: string
    expiresIn: number
}

export interface RegisterResponse {
    id: number
    fullName: string
    email: string
    role: UserRole
    message: string
}

export interface AuthError {
    error?: string
    message?: string
}
