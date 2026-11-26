
import {
    Activity,
    ArrowRight,
    BookOpen,
    GraduationCap,
    ShieldCheck,
    Trophy,
    UserRound,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '../auth/AuthContext'

const quickLinks = [
    {
        title: 'My Examinations',
        description:
            'View assigned exams, schedules, and start available assessments.',
        path: '/student/exams',
        icon: BookOpen,
        iconStyle: 'bg-blue-50 text-blue-600',
    },
    {
        title: 'Attempt History',
        description:
            'Track your previous attempts and resume eligible examinations.',
        path: '/student/history',
        icon: Activity,
        iconStyle: 'bg-amber-50 text-amber-600',
    },
    {
        title: 'My Results',
        description:
            'Review examination scores, marks, and performance.',
        path: '/student/results',
        icon: Trophy,
        iconStyle: 'bg-violet-50 text-violet-600',
    },
    {
        title: 'My Profile',
        description:
            'View your registered student account information.',
        path: '/student/profile',
        icon: UserRound,
        iconStyle: 'bg-emerald-50 text-emerald-600',
    },
]

function StudentHome() {
    const { user } = useAuth()

    const firstName =
        user?.fullName?.trim().split(/\s+/)[0] || 'Student'

    return (
        <main className="mx-auto max-w-7xl p-5 sm:p-8">
            <div className="mb-8">
                <p className="text-sm font-semibold text-blue-600">
                    Student Dashboard
                </p>

                <h1 className="mt-2 text-3xl font-bold text-slate-900">
                    Welcome back, {firstName}!
                </h1>

                <p className="mt-3 text-sm text-slate-500">
                    Choose a function below to access its
                    dedicated page.
                </p>
            </div>

            <section className="mb-8 rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-700 p-7 text-white sm:p-9">
                <div className="flex flex-wrap items-center justify-between gap-6">
                    <div className="max-w-xl">
                        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                            <GraduationCap size={27} />
                        </div>

                        <h2 className="text-2xl font-bold">
                            Ready for your next examination?
                        </h2>

                        <p className="mt-3 text-sm leading-6 text-blue-100">
                            Review your assigned examinations and
                            start an available assessment.
                        </p>

                        <Link
                            to="/student/exams"
                            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                        >
                            My Examinations
                            <ArrowRight size={18} />
                        </Link>
                    </div>

                    <BookOpen
                        size={100}
                        className="hidden shrink-0 text-white/20 sm:block"
                    />
                </div>
            </section>

            <section>
                <h2 className="text-xl font-bold text-slate-900">
                    Quick Access
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                    Each student function has its own page.
                </p>

                <div className="mt-5 grid gap-5 md:grid-cols-2">
                    {quickLinks.map((item) => {
                        const Icon = item.icon

                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                className="group rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-blue-200 hover:shadow-sm"
                            >
                                <div
                                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.iconStyle}`}
                                >
                                    <Icon size={24} />
                                </div>

                                <h3 className="mt-5 text-lg font-bold text-slate-900">
                                    {item.title}
                                </h3>

                                <p className="mt-2 text-sm leading-6 text-slate-500">
                                    {item.description}
                                </p>

                                <div className="mt-5 flex items-center gap-2 text-sm font-semibold text-blue-600">
                                    Open Page
                                    <ArrowRight
                                        size={17}
                                        className="transition group-hover:translate-x-1"
                                    />
                                </div>
                            </Link>
                        )
                    })}
                </div>
            </section>

            <section className="mt-8 flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-6">
                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600">
                    <ShieldCheck size={23} />
                </div>

                <div>
                    <h3 className="font-semibold text-slate-900">
                        Examination Reminder
                    </h3>

                    <p className="mt-2 text-sm leading-6 text-slate-500">
                        Save your answers before submitting an
                        examination. Submission is final, and
                        completed results can be viewed from
                        the My Results page.
                    </p>
                </div>
            </section>
        </main>
    )
}

export default StudentHome
