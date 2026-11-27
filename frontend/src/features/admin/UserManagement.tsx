
import {
    Fragment,
    useEffect,
    useMemo,
    useState,
} from 'react'

import {
    ArrowLeft,
    CheckCircle2,
    Filter,
    GraduationCap,
    LoaderCircle,
    MoreHorizontal,
    RefreshCw,
    Search,
    ShieldCheck,
    UserPlus,
    Users,
} from 'lucide-react'

import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'

import adminService, {
    getUserManagementError,
} from '../../services/adminService'

import type {
    UserManagementResponse,
} from '../../types/admin'

type UserRole = UserManagementResponse['role']
type UserStatus = 'Active' | 'Inactive'

const roleStyle: Record<UserRole, string> = {
    ADMIN: 'bg-purple-50 text-purple-700',
    TEACHER: 'bg-blue-50 text-blue-700',
    STUDENT: 'bg-emerald-50 text-emerald-700',
}

function formatDate(value: string): string {
    if (!value) return '—'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
        return '—'
    }

    return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    })
}

function UserManagement() {
    const { user: currentUser } = useAuth()

    const [users, setUsers] = useState<
        UserManagementResponse[]
    >([])

    const [search, setSearch] = useState('')
    const [roleFilter, setRoleFilter] = useState('ALL')
    const [statusFilter, setStatusFilter] = useState('ALL')

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [feedback, setFeedback] = useState('')

    const [refreshKey, setRefreshKey] = useState(0)

    const [actionUserId, setActionUserId] = useState<
        number | null
    >(null)

    const [selectedRole, setSelectedRole] =
        useState<UserRole>('STUDENT')

    const [busyUserId, setBusyUserId] = useState<
        number | null
    >(null)

    useEffect(() => {
        let active = true

        void adminService
            .getUsers()
            .then((response) => {
                if (!active) return

                setUsers(response)
                setError('')
            })
            .catch((err: unknown) => {
                if (!active) return

                setError(getUserManagementError(err))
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

    const filteredUsers = useMemo(() => {
        const query = search.trim().toLowerCase()

        return users.filter((user) => {
            const matchesSearch =
                user.fullName.toLowerCase().includes(query) ||
                user.email.toLowerCase().includes(query)

            const matchesRole =
                roleFilter === 'ALL' ||
                user.role === roleFilter

            const status: UserStatus = user.enabled
                ? 'Active'
                : 'Inactive'

            const matchesStatus =
                statusFilter === 'ALL' ||
                statusFilter === status

            return (
                matchesSearch &&
                matchesRole &&
                matchesStatus
            )
        })
    }, [users, search, roleFilter, statusFilter])

    const teacherCount = users.filter(
        (user) => user.role === 'TEACHER'
    ).length

    const studentCount = users.filter(
        (user) => user.role === 'STUDENT'
    ).length

    const handleRefresh = () => {
        if (busyUserId !== null) return

        setLoading(true)
        setError('')
        setFeedback('')
        setActionUserId(null)

        setRefreshKey((previous) => previous + 1)
    }

    const handleToggleActions = (
        user: UserManagementResponse
    ) => {
        if (busyUserId !== null) return

        if (user.id === currentUser?.id) return

        if (actionUserId === user.id) {
            setActionUserId(null)
            return
        }

        setActionUserId(user.id)
        setSelectedRole(user.role)
        setError('')
        setFeedback('')
    }

    const replaceUser = (
        updatedUser: UserManagementResponse
    ) => {
        setUsers((previous) =>
            previous.map((existing) =>
                existing.id === updatedUser.id
                    ? updatedUser
                    : existing
            )
        )
    }

    const handleRoleUpdate = async (
        target: UserManagementResponse
    ) => {
        if (busyUserId !== null) return

        if (target.id === currentUser?.id) return

        if (selectedRole === target.role) {
            setFeedback('The selected user already has this role.')
            setActionUserId(null)
            return
        }

        const confirmed = window.confirm(
            `Change the role of ${target.fullName}?\n\n` +
            `Current role: ${target.role}\n` +
            `New role: ${selectedRole}\n\n` +
            (
                selectedRole === 'ADMIN'
                    ? 'Warning: ADMIN grants platform-wide privileges.\n\n'
                    : ''
            ) +
            'The new permissions take effect on subsequent API requests.'
        )

        if (!confirmed) return

        setBusyUserId(target.id)
        setError('')
        setFeedback('')

        try {
            const updatedUser =
                await adminService.updateUserRole(
                    target.id,
                    selectedRole
                )

            replaceUser(updatedUser)

            setFeedback(
                `${updatedUser.fullName}'s role was updated to ` +
                `${updatedUser.role}.`
            )

            setActionUserId(null)
        } catch (err) {
            setError(getUserManagementError(err))
        } finally {
            setBusyUserId(null)
        }
    }

    const handleStatusUpdate = async (
        target: UserManagementResponse
    ) => {
        if (busyUserId !== null) return

        if (target.id === currentUser?.id) return

        const nextEnabled = !target.enabled
        const action = nextEnabled ? 'enable' : 'disable'

        const confirmed = window.confirm(
            `Are you sure you want to ${action} ` +
            `${target.fullName} (${target.email})?\n\n` +
            (
                nextEnabled
                    ? 'The user will be allowed to authenticate again.'
                    : 'The user will be blocked from logging in and from making authenticated API requests.'
            )
        )

        if (!confirmed) return

        setBusyUserId(target.id)
        setError('')
        setFeedback('')

        try {
            const updatedUser =
                await adminService.updateUserStatus(
                    target.id,
                    nextEnabled
                )

            replaceUser(updatedUser)

            setFeedback(
                `${updatedUser.fullName}'s account has been ` +
                `${updatedUser.enabled ? 'enabled' : 'disabled'}.`
            )

            setActionUserId(null)
        } catch (err) {
            setError(getUserManagementError(err))
        } finally {
            setBusyUserId(null)
        }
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
                            Manage platform accounts, roles, and access.
                        </p>
                    </div>

                    <button
                        type="button"
                        disabled
                        title="User creation is not implemented yet"
                        className="flex cursor-not-allowed items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white opacity-60"
                    >
                        <UserPlus size={18} />
                        Add User
                    </button>
                </div>

                {error && (
                    <div
                        role="alert"
                        className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
                    >
                        <p className="text-sm text-red-700">
                            {error}
                        </p>

                        <button
                            type="button"
                            onClick={handleRefresh}
                            disabled={busyUserId !== null}
                            className="flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                        >
                            <RefreshCw size={15} />
                            Retry
                        </button>
                    </div>
                )}

                {feedback && (
                    <div
                        role="status"
                        className="mb-6 flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800"
                    >
                        <CheckCircle2 size={19} />
                        {feedback}
                    </div>
                )}

                <section className="mb-6 grid gap-4 sm:grid-cols-3">
                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-slate-500">
                                Total Users
                            </p>
                            <Users
                                className="text-blue-600"
                                size={21}
                            />
                        </div>

                        <p className="mt-3 text-3xl font-bold text-slate-900">
                            {loading ? '—' : users.length}
                        </p>
                    </article>

                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-slate-500">
                                Teachers
                            </p>
                            <ShieldCheck
                                className="text-purple-600"
                                size={21}
                            />
                        </div>

                        <p className="mt-3 text-3xl font-bold text-slate-900">
                            {loading ? '—' : teacherCount}
                        </p>
                    </article>

                    <article className="rounded-2xl border border-slate-200 bg-white p-5">
                        <div className="flex items-center justify-between">
                            <p className="text-sm text-slate-500">
                                Students
                            </p>
                            <GraduationCap
                                className="text-emerald-600"
                                size={21}
                            />
                        </div>

                        <p className="mt-3 text-3xl font-bold text-slate-900">
                            {loading ? '—' : studentCount}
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
                                <Search
                                    size={17}
                                    className="text-slate-400"
                                />

                                <input
                                    type="search"
                                    aria-label="Search users"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder="Search users..."
                                    className="w-full text-sm outline-none sm:w-48"
                                />
                            </div>

                            <div className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5">
                                <Filter
                                    size={17}
                                    className="text-slate-400"
                                />

                                <select
                                    aria-label="Filter by role"
                                    value={roleFilter}
                                    onChange={(event) =>
                                        setRoleFilter(event.target.value)
                                    }
                                    className="bg-transparent text-sm outline-none"
                                >
                                    <option value="ALL">All roles</option>
                                    <option value="ADMIN">Admin</option>
                                    <option value="TEACHER">Teacher</option>
                                    <option value="STUDENT">Student</option>
                                </select>
                            </div>

                            <select
                                aria-label="Filter by status"
                                value={statusFilter}
                                onChange={(event) =>
                                    setStatusFilter(event.target.value)
                                }
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none"
                            >
                                <option value="ALL">All statuses</option>
                                <option value="Active">Active</option>
                                <option value="Inactive">Inactive</option>
                            </select>

                            <button
                                type="button"
                                onClick={handleRefresh}
                                disabled={loading || busyUserId !== null}
                                title="Refresh users"
                                aria-label="Refresh users"
                                className="flex items-center justify-center rounded-xl border border-slate-200 px-3 py-2.5 text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                            >
                                <RefreshCw
                                    size={18}
                                    className={loading ? 'animate-spin' : ''}
                                />
                            </button>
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
                                        const isSelf =
                                            user.id === currentUser?.id

                                        const expanded =
                                            actionUserId === user.id

                                        const busy =
                                            busyUserId === user.id

                                        return (
                                            <Fragment key={user.id}>
                                                <tr className="hover:bg-slate-50">
                                                    <td className="px-5 py-4">
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 font-bold text-blue-700">
                                                                {user.fullName
                                                                    .charAt(0)
                                                                    .toUpperCase()}
                                                            </div>

                                                            <div>
                                                                <p className="text-sm font-semibold text-slate-800">
                                                                    {user.fullName}
                                                                    {isSelf && (
                                                                        <span className="ml-2 text-xs font-normal text-blue-600">
                                                                            (You)
                                                                        </span>
                                                                    )}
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
                                                            className={
                                                                'rounded-full px-3 py-1 text-xs font-semibold ' +
                                                                (
                                                                    user.enabled
                                                                        ? 'bg-emerald-50 text-emerald-700'
                                                                        : 'bg-slate-100 text-slate-600'
                                                                )
                                                            }
                                                        >
                                                            {user.enabled
                                                                ? 'Active'
                                                                : 'Inactive'}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4 text-sm text-slate-600">
                                                        {formatDate(user.createdAt)}
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                isSelf ||
                                                                busyUserId !== null
                                                            }
                                                            onClick={() =>
                                                                handleToggleActions(user)
                                                            }
                                                            aria-label={
                                                                `Manage ${user.fullName}`
                                                            }
                                                            aria-expanded={expanded}
                                                            title={
                                                                isSelf
                                                                    ? 'You cannot change your own role or status'
                                                                    : 'Manage user'
                                                            }
                                                            className="rounded-lg p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                        >
                                                            {busy ? (
                                                                <LoaderCircle
                                                                    size={19}
                                                                    className="animate-spin"
                                                                />
                                                            ) : (
                                                                <MoreHorizontal size={19} />
                                                            )}
                                                        </button>
                                                    </td>
                                                </tr>

                                                {expanded && !isSelf && (
                                                    <tr className="bg-blue-50/40">
                                                        <td
                                                            colSpan={5}
                                                            className="px-5 py-5"
                                                        >
                                                            <div className="rounded-xl border border-blue-100 bg-white p-5">
                                                                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                                                                    <div>
                                                                        <h3 className="font-semibold text-slate-900">
                                                                            Manage {user.fullName}
                                                                        </h3>

                                                                        <p className="mt-1 text-xs text-slate-500">
                                                                            User ID: {user.id}
                                                                        </p>
                                                                    </div>

                                                                    <button
                                                                        type="button"
                                                                        disabled={
                                                                            busyUserId !== null
                                                                        }
                                                                        onClick={() =>
                                                                            setActionUserId(null)
                                                                        }
                                                                        className="text-sm font-medium text-slate-500 hover:text-slate-900 disabled:opacity-50"
                                                                    >
                                                                        Close
                                                                    </button>
                                                                </div>

                                                                <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                                                                    <div className="space-y-2">
                                                                        <label
                                                                            htmlFor={`role-${user.id}`}
                                                                            className="block text-sm font-semibold text-slate-700"
                                                                        >
                                                                            Account Role
                                                                        </label>

                                                                        <div className="flex flex-wrap items-center gap-3">
                                                                            <select
                                                                                id={`role-${user.id}`}
                                                                                value={selectedRole}
                                                                                disabled={
                                                                                    busyUserId !== null
                                                                                }
                                                                                onChange={(event) =>
                                                                                    setSelectedRole(
                                                                                        event.target.value as UserRole
                                                                                    )
                                                                                }
                                                                                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                                                            >
                                                                                <option value="STUDENT">
                                                                                    Student
                                                                                </option>

                                                                                <option value="TEACHER">
                                                                                    Teacher
                                                                                </option>

                                                                                <option value="ADMIN">
                                                                                    Admin
                                                                                </option>
                                                                            </select>

                                                                            <button
                                                                                type="button"
                                                                                disabled={
                                                                                    busyUserId !== null ||
                                                                                    selectedRole === user.role
                                                                                }
                                                                                onClick={() =>
                                                                                    void handleRoleUpdate(user)
                                                                                }
                                                                                className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                                                            >
                                                                                {busy
                                                                                    ? 'Saving...'
                                                                                    : 'Save Role'}
                                                                            </button>
                                                                        </div>

                                                                        <p className="text-xs text-slate-500">
                                                                            Role changes update backend
                                                                            permissions immediately.
                                                                        </p>
                                                                    </div>

                                                                    <div className="space-y-2">
                                                                        <p className="text-sm font-semibold text-slate-700">
                                                                            Account Access
                                                                        </p>

                                                                        <button
                                                                            type="button"
                                                                            disabled={
                                                                                busyUserId !== null
                                                                            }
                                                                            onClick={() =>
                                                                                void handleStatusUpdate(user)
                                                                            }
                                                                            className={
                                                                                'rounded-lg border px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ' +
                                                                                (
                                                                                    user.enabled
                                                                                        ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                                                                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                                                )
                                                                            }
                                                                        >
                                                                            {busy
                                                                                ? 'Updating...'
                                                                                : user.enabled
                                                                                    ? 'Disable Account'
                                                                                    : 'Enable Account'}
                                                                        </button>

                                                                        <p className="text-xs text-slate-500">
                                                                            Disabled users cannot
                                                                            authenticate.
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </Fragment>
                                        )
                                    })}

                                {!loading &&
                                    !error &&
                                    filteredUsers.length === 0 && (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-5 py-12 text-center text-sm text-slate-500"
                                            >
                                                No users match your search or filters.
                                            </td>
                                        </tr>
                                    )}

                                {!loading &&
                                    error &&
                                    users.length === 0 && (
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
                    User roles and account status are managed through
                    protected ExamSphere APIs. Your own administrator
                    account cannot be modified here. User creation is
                    not yet implemented.
                </p>
            </div>
        </main>
    )
}

export default UserManagement
