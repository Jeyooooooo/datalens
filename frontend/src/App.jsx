import { lazy, Suspense } from 'react'
import { Link, Route, Routes } from 'react-router'
import Header from './components/Header'
import Loader from './components/Loader'
import About from './pages/About'
import Landing from './pages/Landing'
import Upload from './pages/Upload'

// The Analysis page includes the charting library, which is large, so it's
// downloaded only when needed. This keeps the landing page fast.
const Analysis = lazy(() => import('./pages/Analysis'))

export default function App() {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">
        <Suspense fallback={<Loader />}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/upload" element={<Upload />} />
            <Route path="/analysis" element={<Analysis />} />
            <Route path="/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-2xl font-bold text-stone-900">Page not found</h1>
      <Link to="/" className="mt-4 inline-block font-medium text-accent hover:underline">
        Go to the home page
      </Link>
    </div>
  )
}
