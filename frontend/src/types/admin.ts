
export interface AdminDashboardStats {
    totalUsers: number
    totalExams: number
    totalStudents: number
    activeExams: number
}

export interface UserManagementResponse {
    id: number
    fullName: string
    email: string
    role: 'ADMIN' | 'TEACHER' | 'STUDENT'
    enabled: boolean
    createdAt: string
}
