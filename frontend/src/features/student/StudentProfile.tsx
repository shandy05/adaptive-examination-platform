
import {
    ArrowLeft,
    GraduationCap,
    Mail,
    ShieldCheck,
    UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'

function StudentProfile() {
    const { user } = useAuth()

    return (
        <main className="mx-auto max-w-5xl p-5 sm:p-8">
            <Link
                to="/student"
                className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-600"
            >
                <ArrowLeft size={17} />
                Back to Dashboard
            </Link>

            <div className="mb-8">
                <h1 className="text-2xl font-bold text-slate-900">
                    My Profile
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    View your ExamSphere student account details.
                </p>
            </div>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="h-28 bg-gradient-to-r from-blue-600 to-indigo-700" />

                <div className="px-6 pb-7 sm:px-8">
                    <div className="-mt-9 flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-white bg-blue-100 text-blue-700 shadow-sm">
                        <GraduationCap size={35} />
                    </div>

                    <h2 className="mt-4 text-xl font-bold text-slate-900">
                        {user?.fullName || 'Student'}
                    </h2>

                    <p className="mt-1 text-sm text-slate-500">
                        ExamSphere Student
                    </p>
                </div>

                <div className="border-t border-slate-100 px-6 py-7 sm:px-8">
                    <h3 className="mb-5 text-lg font-semibold text-slate-900">
                        Account Information
                    </h3>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                <UserRound size={17} />
                                Full Name
                            </div>

                            <p className="mt-3 font-semibold text-slate-900">
                                {user?.fullName || '—'}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                <Mail size={17} />
                                Email Address
                            </div>

                            <p className="mt-3 break-all font-semibold text-slate-900">
                                {user?.email || '—'}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                <ShieldCheck size={17} />
                                Account Role
                            </div>

                            <p className="mt-3 font-semibold text-slate-900">
                                {user?.role || 'STUDENT'}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 p-4">
                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                <GraduationCap size={17} />
                                User ID
                            </div>

                            <p className="mt-3 font-semibold text-slate-900">
                                {user?.id ?? '—'}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            <p className="mt-5 text-xs text-slate-500">
                Profile information is currently read-only.
                Account editing is not enabled in this version.
            </p>
        </main>
    )
}

export default StudentProfile
