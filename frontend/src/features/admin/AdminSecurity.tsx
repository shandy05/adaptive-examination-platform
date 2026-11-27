
import { useState, type FormEvent } from 'react'
import {
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'
import adminAccountService, {
  getAdminAccountError,
} from '../../services/adminAccountService'

function AdminSecurity() {
  const navigate = useNavigate()
  const { logout } = useAuth()

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showPasswords, setShowPasswords] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault()

    if (saving) return

    setError('')

    if (newPassword.length < 12) {
      setError(
        'New password must contain at least 12 characters.'
      )
      return
    }

    if (new TextEncoder().encode(newPassword).length > 72) {
      setError(
        'New password must not exceed 72 UTF-8 bytes.'
      )
      return
    }

    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }

    if (currentPassword === newPassword) {
      setError(
        'New password must differ from the current password.'
      )
      return
    }

    setSaving(true)

    try {
      await adminAccountService.changePassword({
        currentPassword,
        newPassword,
      })

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      logout()

      navigate('/login?passwordChanged=1', {
        replace: true,
      })
    } catch (err) {
      setError(
        getAdminAccountError(
          err,
          'Unable to change password. Please try again.'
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
          Account Protection
        </p>

        <h1 className="mt-2 text-2xl font-bold text-slate-900">
          Security Settings
        </h1>

        <p className="mt-2 text-sm text-slate-500">
          Protect your administrator account and manage
          your password.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
              <KeyRound size={22} />
            </div>

            <div>
              <h2 className="font-bold text-slate-900">
                Change Password
              </h2>

              <p className="text-sm text-slate-500">
                Confirm your current password to set a new one.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="current-admin-password"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Current Password
              </label>

              <input
                id="current-admin-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(event) =>
                  setCurrentPassword(event.target.value)
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="Enter your current password"
              />
            </div>

            <div>
              <label
                htmlFor="new-admin-password"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                New Password
              </label>

              <input
                id="new-admin-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={12}
                value={newPassword}
                onChange={(event) =>
                  setNewPassword(event.target.value)
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="At least 12 characters"
              />
            </div>

            <div>
              <label
                htmlFor="confirm-admin-password"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Confirm New Password
              </label>

              <input
                id="confirm-admin-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="Re-enter your new password"
              />
            </div>

            <button
              type="button"
              onClick={() =>
                setShowPasswords((previous) => !previous)
              }
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-blue-600"
            >
              {showPasswords ? (
                <EyeOff size={17} />
              ) : (
                <Eye size={17} />
              )}

              {showPasswords
                ? 'Hide passwords'
                : 'Show passwords'}
            </button>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <div className="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-800">
              Your new password must be at least 12
              characters long and must differ from your
              current password. After changing it, you'll
              be signed out of this browser.
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <LoaderCircle
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <LockKeyhole size={18} />
              )}

              {saving
                ? 'Updating Password...'
                : 'Update Password'}
            </button>
          </form>
        </section>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck size={24} />
            </div>

            <h3 className="font-bold text-slate-900">
              Account Security
            </h3>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              Administrator endpoints require JWT
              authentication and backend role authorization.
            </p>

            <p className="mt-3 text-sm leading-6 text-slate-600">
              Your current password is verified on the server
              before a replacement password is saved with BCrypt.
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
            <p className="text-sm font-semibold text-amber-900">
              Session security
            </p>

            <p className="mt-2 text-sm leading-6 text-amber-800">
              Changing your password signs out this browser.
              Previously issued JWTs may remain valid until
              expiry because token revocation is not yet
              implemented.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}

export default AdminSecurity
