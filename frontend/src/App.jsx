import { lazy, Suspense } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import Footer from './components/Footer'
import Header from './components/Header'
import Loader from './components/Loader'
import About from './pages/About'
import Landing from './pages/Landing'
import Upload from './pages/Upload'

// The Analysis page includes the charting library, which is large, so it's
// downloaded only when needed. This keeps the landing page fast.
const Analysis = lazy(() => import('./pages/Analysis'))

export default function App() {
  // Keyed by the path, so each new page fades in (tab changes within a page don't).
  const { pathname } = useLocation()

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Suspense fallback={<Loader />}>
          <div key={pathname} className="animate-fade-up">
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/upload" element={<Upload />} />
              <Route path="/analysis" element={<Analysis />} />
              <Route path="/about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </div>
        </Suspense>
      </main>
      <Footer />
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-2xl font-bold text-ink">Page not found</h1>
      <Link to="/" className="mt-4 inline-block font-medium text-accent-dark hover:underline">
        Go to the home page
      </Link>
    </div>
  )
}
