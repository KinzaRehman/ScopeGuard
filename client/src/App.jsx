import { Component, useEffect } from 'react'
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from './lib/auth.jsx'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Home from './pages/Home.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Contract from './pages/Contract.jsx'
import Invoices from './pages/Invoices.jsx'
import Review from './pages/Review.jsx'
import Simulator from './pages/Simulator.jsx'
import Reports from './pages/Reports.jsx'
import SignIn from './pages/SignIn.jsx'
import Privacy from './pages/Privacy.jsx'
import AuditLog from './pages/AuditLog.jsx'

function FocusOnRouteChange() {
  const { pathname } = useLocation()
  useEffect(() => {
    const h1 = document.querySelector('#main-content h1')
    if (h1) h1.focus()
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

// If a page crashes during render, React would otherwise unmount the whole
// app to a blank page with no explanation. Show a readable error instead.
class PageErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  render() {
    if (this.state.error) {
      return (
        <div>
          <h1 tabIndex={-1}>Something went wrong on this page</h1>
          <div className="card" role="alert">
            <p>The page could not be shown. Try reloading it; if it keeps happening, tell the team what you were doing when it broke.</p>
            <p><button className="btn btn-primary" onClick={() => window.location.reload()}>Reload the page</button></p>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FocusOnRouteChange />
        <Layout>
          <PageErrorBoundary>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/signin" element={<SignIn />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/contract" element={<ProtectedRoute><Contract /></ProtectedRoute>} />
            <Route path="/invoices" element={<ProtectedRoute><Invoices /></ProtectedRoute>} />
            <Route path="/review" element={<ProtectedRoute><Review /></ProtectedRoute>} />
            <Route path="/simulator" element={<ProtectedRoute><Simulator /></ProtectedRoute>} />
            <Route path="/forecasts" element={<ProtectedRoute><Simulator /></ProtectedRoute>} />
            <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
            <Route path="/audit" element={<ProtectedRoute><AuditLog /></ProtectedRoute>} />
            <Route path="*" element={<Home />} />
          </Routes>
          </PageErrorBoundary>
        </Layout>
      </AuthProvider>
    </BrowserRouter>
  )
}
