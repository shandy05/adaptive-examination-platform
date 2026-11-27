
import { useEffect, useState } from 'react'
import {
  Activity,
  ArrowRight,
  BookOpen,
  GraduationCap,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'
import adminService from '../../services/adminService'
import type { AdminDashboardStats } from '../../types/admin'

function AdminDashboard() {
  const { user } = useAuth()

  const [stats, setStats] =
    useState<AdminDashboardStats | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let active = true

    const loadStats = async () => {
      try {
        if (active) {
          setLoading(true)
          setError('')
        }

        const data =
          await adminService.getDashboardStats()

        if (active) {
          setStats(data)
        }
      } catch {
        if (active) {
          setError(
            'Unable to load dashboard statistics. Please try again.'
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadStats()

    return () => {
      active = false
    }
  }, [refreshKey])

  const refreshDashboard = () => {
    setRefreshKey((previous) => previous + 1)
  }

  const statCards = [
    {
      title: 'Total Users',
      value: stats?.totalUsers,
      description: 'Registered platform users',
      icon: Users,
      iconStyle: 'bg-blue-50 text-blue-600',
    },
    {
      title: 'Total Examinations',
      value: stats?.totalExams,
      description: 'Examinations created',
      icon: BookOpen,
      iconStyle: 'bg-purple-50 text-purple-600',
    },
    {
      title: 'Students',
      value: stats?.totalStudents,
      description: 'Registered student accounts',
      icon: GraduationCap,
      iconStyle: 'bg-emerald-50 text-emerald-600',
    },
    {
      title: 'Active Examinations',
      value: stats?.activeExams,
      description: 'Currently running examinations',
      icon: Activity,
      iconStyle: 'bg-orange-50 text-orange-600',
    },
  ]

  const quickActions = [
    {
      title: 'User Management',
      description:
        'View registered accounts, roles, and account status.',
      icon: Users,
      to: '/admin/users',
    },
    {
      title: 'Examination Management',
      description:
        'Review examinations and their current status.',
      icon: BookOpen,
      to: '/admin/exams',
    },
  ]

  return (
    <div className="mx-auto w-full max-w-7xl p-5 sm:p-8">
      {/* Welcome section */}
      <section className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-blue-600">
            Administration Overview
          </p>

          <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            Welcome back, {user?.fullName ?? 'Administrator'}
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Monitor and manage your ExamSphere platform.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshDashboard}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw
            size={17}
            className={loading ? 'animate-spin' : ''}
          />
          Refresh
        </button>
      </section>

      {/* Error state */}
      {error && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>

            <button
              type="button"
              onClick={refreshDashboard}
              className="font-semibold underline underline-offset-2"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Statistics */}
      <section
        aria-label="Platform statistics"
        className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4"
      >
        {statCards.map((stat) => {
          const Icon = stat.icon

          return (
            <article
              key={stat.title}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-medium text-slate-500">
                  {stat.title}
                </p>

                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.iconStyle}`}
                >
                  <Icon size={21} />
                </div>
              </div>

              <p
                className="mt-5 text-3xl font-bold text-slate-900"
                aria-busy={loading}
              >
                {loading
                  ? '...'
                  : error
                    ? '—'
                    : (stat.value ?? '—')}
              </p>

              <p className="mt-2 text-xs text-slate-500">
                {stat.description}
              </p>
            </article>
          )
        })}
      </section>

      {/* Quick actions */}
      <section className="mt-8">
        <div className="mb-5">
          <h2 className="text-xl font-bold text-slate-900">
            Quick Actions
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Access your main administrative tools.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {quickActions.map((action) => {
            const Icon = action.icon

            return (
              <Link
                key={action.to}
                to={action.to}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <Icon size={23} />
                  </div>

                  <ArrowRight
                    size={19}
                    className="text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-blue-600"
                  />
                </div>

                <h3 className="mt-5 text-base font-bold text-slate-900">
                  {action.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {action.description}
                </p>
              </Link>
            )
          })}
        </div>
      </section>

      {/* Account information */}
      <section className="mt-8 grid gap-5 lg:grid-cols-3">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck size={22} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Administrative Access
              </h2>

              <p className="text-xs text-slate-500">
                Role-based platform administration
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
            <p className="font-semibold text-slate-800">
              Administrator Session
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-600">
              Your account is authenticated with
              administrator-level access. Administrative
              API operations remain subject to backend
              authorization checks.
            </p>
          </div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">
            Account Information
          </h2>

          <div className="mt-5 space-y-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Full Name
              </p>

              <p className="mt-1 break-words text-sm font-semibold text-slate-800">
                {user?.fullName ?? '—'}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Email Address
              </p>

              <p className="mt-1 break-all text-sm font-semibold text-slate-800">
                {user?.email ?? '—'}
              </p>
            </div>

            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                Account Role
              </p>

              <p className="mt-1 text-sm font-semibold text-blue-700">
                Administrator
              </p>
            </div>
          </div>
        </article>
      </section>
    </div>
  )
}

export default AdminDashboard
