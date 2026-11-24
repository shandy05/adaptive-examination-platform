
import { useState, type FormEvent } from 'react'
import {
    ArrowRight,
    Eye,
    EyeOff,
    GraduationCap,
    LockKeyhole,
    Mail,
    User,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from './AuthContext'

function RegisterPage() {
    const navigate = useNavigate()
    const { register } = useAuth()

    const [fullName, setFullName] = useState('')
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        setError('')

        if (fullName.trim().length < 2 || fullName.trim().length > 100) {
            setError('Full name must contain between 2 and 100 characters.')
            return
        }

        if (new TextEncoder().encode(password).length > 72) {
            setError('Password cannot exceed 72 bytes.')
            return
        }

        setLoading(true)

        try {
            await register({
                fullName: fullName.trim(),
                email: email.trim(),
                password,
            })

            navigate('/login', {
                replace: true,
                state: { message: 'Account created successfully. Please sign in.' },
            })
        } catch (err: unknown) {
            const message =
                typeof err === 'object' &&
                    err !== null &&
                    'response' in err &&
                    typeof err.response === 'object' &&
                    err.response !== null &&
                    'data' in err.response &&
                    typeof err.response.data === 'object' &&
                    err.response.data !== null &&
                    'error' in err.response.data &&
                    typeof err.response.data.error === 'string'
                    ? err.response.data.error
                    : 'Unable to create your account. Please check your details and try again.'

            setError(message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
            <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-200/70 lg:grid-cols-2">
                <section className="hidden flex-col justify-between bg-slate-950 p-12 text-white lg:flex">
                    <div className="flex items-center gap-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600">
                            <GraduationCap size={26} />
                        </div>
                        <span className="text-2xl font-bold">ExamSphere</span>
                    </div>

                    <div>
                        <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-blue-400">
                            Start Your Journey
                        </p>
                        <h1 className="text-4xl font-bold leading-tight">
                            Learn smarter. Perform better.
                        </h1>
                        <p className="mt-5 max-w-sm leading-7 text-slate-400">
                            Create your account and experience intelligent examinations
                            designed to help you understand your progress.
                        </p>
                    </div>

                    <p className="text-sm text-slate-500">
                        © 2026 ExamSphere. All rights reserved.
                    </p>
                </section>

                <section className="p-7 sm:p-12">
                    <div className="mb-8 lg:hidden">
                        <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
                                <GraduationCap size={23} />
                            </div>
                            <span className="text-xl font-bold">ExamSphere</span>
                        </div>
                    </div>

                    <div className="mb-8">
                        <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                            Create account
                        </h2>
                        <p className="mt-2 text-sm text-slate-500">
                            Register as a student to get started with ExamSphere.
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div>
                            <label
                                htmlFor="fullName"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Full name
                            </label>
                            <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                <User size={19} className="text-slate-400" />
                                <input
                                    id="fullName"
                                    type="text"
                                    autoComplete="name"
                                    required
                                    minLength={2}
                                    maxLength={100}
                                    value={fullName}
                                    onChange={(event) => setFullName(event.target.value)}
                                    placeholder="Enter your full name"
                                    className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="email"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Email address
                            </label>
                            <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                <Mail size={19} className="text-slate-400" />
                                <input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    maxLength={254}
                                    value={email}
                                    onChange={(event) => setEmail(event.target.value)}
                                    placeholder="you@example.com"
                                    className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="password"
                                className="mb-2 block text-sm font-semibold text-slate-700"
                            >
                                Password
                            </label>
                            <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100">
                                <LockKeyhole size={19} className="text-slate-400" />
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    autoComplete="new-password"
                                    required
                                    minLength={8}
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    placeholder="At least 8 characters"
                                    className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                                />
                                <button
                                    type="button"
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="text-slate-400 hover:text-slate-700"
                                >
                                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                                </button>
                            </div>
                            <p className="mt-2 text-xs text-slate-400">
                                Minimum 8 characters. Maximum 72 UTF-8 bytes.
                            </p>
                        </div>

                        {error && (
                            <div
                                role="alert"
                                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                            >
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {loading ? 'Creating account...' : 'Create account'}
                            {!loading && <ArrowRight size={18} />}
                        </button>
                    </form>

                    <p className="mt-8 text-center text-sm text-slate-500">
                        Already have an account?{' '}
                        <Link
                            to="/login"
                            className="font-semibold text-blue-600 hover:text-blue-700"
                        >
                            Sign in
                        </Link>
                    </p>
                </section>
            </div>
        </main>
    )
}

export default RegisterPage
