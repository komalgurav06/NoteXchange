import { Link } from 'react-router-dom'
import BackgroundPattern from '../components/BackgroundPattern'
import Footer from '../components/Footer'
import PageNotFoundArt from '../components/illustrations/PageNotFoundArt'
import Logo from '../components/Logo'
import { PageContainer } from '../components/ui'
import PublicHeader from '../layouts/PublicHeader'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-page">
      <PublicHeader />

      <main className="relative isolate flex flex-1 items-center">
        <BackgroundPattern variant="app" />

        <PageContainer className="relative z-10 flex flex-1 items-center justify-center py-16">
          <div className="nx-card nx-entrance w-full p-8 text-center sm:p-12">
            <div className="mx-auto flex w-full max-w-3xl flex-col items-center">
              <Logo size={64} variant="stacked" />
              <PageNotFoundArt className="mt-4 h-auto w-full max-w-md" />

              <p className="nx-eyebrow mt-6 justify-center">404</p>
              <h1 className="nx-title mt-3 text-fg">Page not found</h1>
              <p className="mt-4 text-sm leading-6 text-fg-secondary sm:text-base">
                The page you are looking for does not exist or may have moved. Head back to
                NoteXchange and continue from there.
              </p>

              <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                <Link className="nx-btn nx-btn-primary px-5 py-3" to="/">
                  Back to home
                </Link>
                <Link className="nx-btn nx-btn-secondary px-5 py-3" to="/login">
                  Go to login
                </Link>
              </div>
            </div>
          </div>
        </PageContainer>
      </main>

      <Footer />
    </div>
  )
}
