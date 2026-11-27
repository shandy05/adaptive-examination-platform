
import { useEffect, useState, type FormEvent } from 'react'
import {
  LoaderCircle,
  Mail,
  Save,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'
import adminAccountService, {
  getAdminAccountError,
  type AdminProfile,
} from '../../services/adminAccountService'

function AdminSettings() {
  const navigate = useNavigate()
  const { logout } = useAuth()

  const [profile, setProfile] = useState<AdminProfile | null>(
    null
  )
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true

    const loadProfile = async () => {
      try {
        const data = await adminAccountService.getProfile()

        if (!active) return

        setProfile(data)
        setFullName(data.fullName)
        setEmail(data.email)
        setError('')
      } catch (err) {
        if (!active) return

        setError(
          getAdminAccountError(
            err,
            'Unable to load administrator profile.'
          )
        )
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadProfile()

    return () => {
      active = false
    }
  }, [])

  const handleSave = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    if (!profile || saving) return

    setError('')
    setMessage('')

    const normalizedName = fullName.trim()
    const normalizedEmail = email.trim().toLowerCase()

    if (normalizedName.length < 2) {
      setError('Full name must contain at least 2 characters.')
      return
    }

    if (
      normalizedName === profile.fullName &&
      normalizedEmail === profile.email.toLowerCase()
    ) {
      setMessage('No profile changes to save.')
      return
    }

    setSaving(true)

    try {
      await adminAccountService.updateProfile({
        fullName: normalizedName,
        email: normalizedEmail,
      })

      // JWT subject is based on the account email.
      // Reauthentication also refreshes the profile
      // shown by the shared Admin layout.
      logout()

      navigate('/login?profileUpdated=1', {
        replace: true,
      })
    } catch (err) {
      setError(
        getAdminAccountError(
          err,
          'Unable to update profile. Please try again.'
        )
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl p-5 sm:p-8">
      <div className="mb-8">
        <p className="text-sm font-semibold text-blue-600">
          Administrator Preferences
        </p>

        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Account Settings
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Manage your administrator profile and account
          information.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <Settings size={22} />
            </div>

            <div>
              <h2 className="font-bold text-slate-900">
                Profile Information
              </h2>

              <p className="text-sm text-slate-500">
                Update your name and login email.
              </p>
            </div>
          </div>

          {loading ? (
            <div
              role="status"
              className="flex items-center gap-3 py-10 text-sm text-slate-500"
            >
              <LoaderCircle
                size={20}
                className="animate-spin"
              />
              Loading profile...
            </div>
          ) : (
            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label
                  htmlFor="admin-full-name"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Full Name
                </label>

                <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-500">
                  <UserRound
                    size={19}
                    className="shrink-0 text-slate-400"
                  />

                  <input
                    id="admin-full-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) =>
                      setFullName(event.target.value)
                    }
                    placeholder="Administrator name"
                    className="w-full bg-transparent text-sm outline-none"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-email"
                  className="mb-2 block text-sm font-semibold text-slate-700"
                >
                  Email Address
                </label>

                <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-500">
                  <Mail
                    size={19}
                    className="shrink-0 text-slate-400"
                  />

                  <input
                    id="admin-email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    value={email}
                    onChange={(event) =>
                      setEmail(event.target.value)
                    }
                    placeholder="admin@example.com"
                    className="w-full bg-transparent text-sm outline-none"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {message && (
                <p
                  role="status"
                  className="text-sm text-slate-600"
                >
                  {message}
                </p>
              )}

              <div className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-800">
                Saving your profile will sign you out.
                Sign in again using your updated email
                and existing password.
              </div>

              <button
                type="submit"
                disabled={saving || !profile}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving ? (
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <Save size={18} />
                )}

                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          )}
        </section>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 text-lg font-bold text-blue-700">
              {profile?.fullName.charAt(0).toUpperCase() ??
                'A'}
            </div>

            <h3 className="font-bold text-slate-900">
              {profile?.fullName ?? 'Administrator'}
            </h3>

            <p className="mt-1 break-all text-sm text-slate-500">
              {profile?.email ?? '—'}
            </p>

            <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700">
              <ShieldCheck size={15} />
              ADMIN
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <h3 className="font-semibold text-slate-900">
              Account Information
            </h3>

            <p className="mt-3 text-sm text-slate-500">
              Account ID: {profile?.id ?? '—'}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Status:{' '}
              {profile
                ? profile.enabled
                  ? 'Active'
                  : 'Disabled'
                : '—'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default AdminSettings
