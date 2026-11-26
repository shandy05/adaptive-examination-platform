
import { useEffect, useMemo, useState } from 'react'
import {
    ArrowLeft,
    Search,
    Users,
    UserPlus,
    ShieldCheck,
    GraduationCap,
    MoreHorizontal,
    Filter,
    RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import adminService from '../../services/adminService'
import type { UserManagementResponse } from '../../types/admin'

type UserRole = UserManagementResponse['role']
type UserStatus = 'Active' | 'Inactive'

function UserManagement() {
    const [users, setUsers] = useState<UserManagementResponse[]>([])
    const [search, setSearch] = useState('')
    const [roleFilter, setRoleFilter] = useState('ALL')
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)

    // Keep initial loading asynchronous and ignore superseded requests.
    useEffect(() => {
        let active = true

        void adminService
            .getUsers()
            .then((response) => {
                if (!active) return

                setUsers(response)
                setError('')
            })
            .catch(() => {
                if (!active) return

                setError(
                    'Unable to load users. Please check your connection and try again.',
                )
            })
            .finally(() => {
                if (active) {
                    setLoading(false)
                }
            })

        return () => {
            active = false
        }
    }, [refreshKey])

    const handleRetry = () => {
        setLoading(true)
        setError('')
        setRefreshKey((previous) => previous + 1)
    }

    const filteredUsers = useMemo(() => {
        return users.filter((user) => {
            const matchesSearch =
                user.fullName.toLowerCase().includes(search.toLowerCase()) ||
                user.email.toLowerCase().includes(search.toLowerCase())

            const matchesRole =
                roleFilter === 'ALL' || user.role === roleFilter

            const userStatus: UserStatus = user.enabled ? 'Active' : 'Inactive'

            const matchesStatus =
                statusFilter === 'ALL' || userStatus === statusFilter

            return matchesSearch && matchesRole && matchesStatus
        })
    }, [users, search, roleFilter, statusFilter])

    const roleStyle: Record<UserRole, string> = {
        ADMIN: 'bg-purple-50 text-purple-700',
        TEACHER: 'bg-blue-50 text-blue-700',
        STUDENT: 'bg-emerald-50 text-emerald-700',
    }

    const formatDate = (date: string) => {
        if (!date) {
            return '—'
        }

        const parsedDate = new Date(date)

        if (Number.isNaN(parsedDate.getTime())) {
            return '—'
        }

        return parsedDate.toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
        })
    }

    return (
        <main className="min-h-screen bg-slate-50 p-5 sm:p-8">
            <div className="mx-auto max-w-7xl">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link
                            to="/admin"
                            className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
                        >
                            <ArrowLeft size={17} />
                            Back to dashboard
                        </Link>

                        <h1 className="text-2xl font-bold text-slate-900">
                            User Management
                        </h1>

                        <p className="mt-2 text-sm text-slate-500">
                            View and organize platform accounts.
                        </p>
                    </div>

                    <button
                        disabled
                        title="User creation will be connected to the backend later"
                        className="flex cursor-not-allowed items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white opacity-60"
                    >
                        <UserPlus size={18} />
                        Add User
                    </button>
                </div>

                {error && (
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                        <p className="text-sm text-red-700">{error}</p>

                        <button
                            onClick={handleRetry}
                            className="flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                        >
                            <RefreshCw size={15} />
                            Retry
                        </button>
                    </div>
                )}

                <section className="mb-6 grid gap-4 sm:grid-cols-3">
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-slate-500">Total Users</p>
                            <Users className="text-blue-600" size={21} />
                        </div>
                        <p className="mt-3 text-3xl font-bold text-slate-900">
                            {loading ? '—' : users.length}
                        </p>
                    </article>

                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-slate-500">Teachers</p>
                            <ShieldCheck className="text-purple-600" size={21} />
                        </div>
                        <p className="mt-3 text-3xl font-bold text-slate-900">
                            {loading
                                ? '—'
                                : users.filter((user) => user.role === 'TEACHER').length}
                        </p>
                    </article>

                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-slate-500">Students</p>
                            <GraduationCap className="text-emerald-600" size={21} />
                        </div>
                        <p className="mt-3 text-3xl font-bold text-slate-900">
                            {loading
                                ? '—'
                                : users.filter((user) => user.role === 'STUDENT').length}
                        </p>
                    </article>
                </section>

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    <div className="flex flex-col gap-4 border-b border-slate-100 p-5 lg:flex-row lg:items-center lg:justify-between">
                        <div>
                            <h2 className="font-bold text-slate-900">
                                Platform Users
                            </h2>
                            <p className="mt-1 text-xs text-slate-500">
                                {loading
                                    ? 'Loading users...'
                                    : `${filteredUsers.length} users displayed`}
                            </p>
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                                <Search size={17} className="text-slate-400" />
                                <input
                                    type="search"
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    placeholder="Search users..."
                                    className="w-full text-sm outline-none sm:w-48"
                                />
                            </div>

                            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                                <Filter size={17} className="text-slate-400" />
                                <select
                                    value={roleFilter}
                                    onChange={(event) => setRoleFilter(event.target.value)}
                                    className="bg-transparent text-sm outline-none"
                                >
                                    <option value="ALL">All roles</option>
                                    <option value="ADMIN">Admin</option>
                                    <option value="TEACHER">Teacher</option>
                                    <option value="STUDENT">Student</option>
                                </select>
                            </div>

                            <select
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value)}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                            >
                                <option value="ALL">All statuses</option>
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[700px] text-left">
                            <thead className="bg-slate-50">
                                <tr className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <th className="px-5 py-4">User</th>
                                    <th className="px-5 py-4">Role</th>
                                    <th className="px-5 py-4">Status</th>
                                    <th className="px-5 py-4">Joined</th>
                                    <th className="px-5 py-4">Actions</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-100">
                                {loading && (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-5 py-12 text-center text-sm text-slate-500"
                                        >
                                            Loading platform users...
                                        </td>
                                    </tr>
                                )}

                                {!loading &&
                                    filteredUsers.map((user) => {
                                        const status: UserStatus = user.enabled
                                            ? 'Active'
                                            : 'Inactive'

                                        return (
                                            <tr key={user.id} className="hover:bg-slate-50">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 font-bold text-blue-700">
                                                            {user.fullName.charAt(0).toUpperCase()}
                                                        </div>

                                                        <div>
                                                            <p className="text-sm font-semibold text-slate-800">
                                                                {user.fullName}
                                                            </p>
                                                            <p className="text-xs text-slate-500">
                                                                {user.email}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${roleStyle[user.role]}`}
                                                    >
                                                        {user.role}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`rounded-full px-3 py-1 text-xs font-semibold ${status === 'Active'
                                                            ? 'bg-emerald-50 text-emerald-700'
                                                            : 'bg-slate-100 text-slate-600'
                                                            }`}
                                                    >
                                                        {status}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4 text-sm text-slate-600">
                                                    {formatDate(user.createdAt)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <button
                                                        disabled
                                                        title="User actions are not implemented yet"
                                                        className="cursor-not-allowed rounded-lg p-2 text-slate-400 opacity-50"
                                                    >
                                                        <MoreHorizontal size={19} />
                                                    </button>
                                                </td>
                                            </tr>
                                        )
                                    })}

                                {!loading && !error && filteredUsers.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-5 py-12 text-center text-sm text-slate-500"
                                        >
                                            No users match your search or filters.
                                        </td>
                                    </tr>
                                )}

                                {!loading && error && users.length === 0 && (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-5 py-12 text-center text-sm text-slate-500"
                                        >
                                            User records could not be displayed.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <p className="mt-4 text-xs text-slate-400">
                    User records are fetched from the ExamSphere backend. User creation
                    and management actions are not yet available.
                </p>
            </div>
        </main>
    )
}

export default UserManagement
