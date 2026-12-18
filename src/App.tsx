import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'

const ComposePage = lazy(() => import('./features/compose/ComposePage'))
const GiftPage = lazy(() => import('./features/gift/GiftPage'))
const ManagePage = lazy(() => import('./features/manage/ManagePage'))

function App() {
  return (
    <Router>
      <Suspense fallback={
        <div className="min-h-screen bg-cream-light flex flex-col items-center justify-center">
          <img src="/assets/wreath.png" className="w-24 h-24 wreath-spin" alt="Loading" />
          <div className="text-crimson font-mono tracking-[0.4em] text-xs font-semibold mt-4">LOADING</div>
        </div>
      }>
        <Routes>
          <Route path="/" element={<Navigate to="/compose" replace />} />
          <Route path="/compose" element={<ComposePage />} />
          <Route path="/g/:id" element={<GiftPage />} />
          <Route path="/manage/:giftId/:token" element={<ManagePage />} />
          <Route path="/preview" element={<GiftPage preview={true} />} />
          <Route path="*" element={<Navigate to="/compose" replace />} />
        </Routes>
      </Suspense>
    </Router>
  )
}

export default App
