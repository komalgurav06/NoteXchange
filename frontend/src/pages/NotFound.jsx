import { Link } from 'react-router-dom'
import PublicHeader from '../layouts/PublicHeader'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50">
      <PublicHeader />

      <main className="mx-auto flex max-w-3xl flex-col items-center px-4 py-20 text-center sm:px-6 lg:py-28">
        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
          404
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">
          Page not found
        </h1>
        <p className="mt-4 max-w-lg text-sm leading-6 text-slate-600 sm:text-base">
          The page you are looking for does not exist or may have moved. Head back to
          NoteXchange and continue from there.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            to="/"
          >
            Back to home
          </Link>
          <Link
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2"
            to="/login"
          >
            Go to login
          </Link>
        </div>
      </main>
    </div>
  )
}
