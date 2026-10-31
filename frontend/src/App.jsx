import { Navigate, Route, Routes } from 'react-router-dom'
import RedirectIfAuthenticated from './components/RedirectIfAuthenticated'
import RequireAuth from './components/RequireAuth'
import RequireRole from './components/RequireRole'
import AdminLayout from './layouts/AdminLayout'
import Dashboard from './pages/Dashboard'
import Home from './pages/Home'
import Login from './pages/Login'
import NotFound from './pages/NotFound'
import Register from './pages/Register'
import Registrations from './pages/admin/Registrations'

export default function App() {
  return (
    <Routes>
      <Route element={<Home />} path="/" />
      <Route
        element={
          <RedirectIfAuthenticated>
            <Register />
          </RedirectIfAuthenticated>
        }
        path="/register"
      />
      <Route
        element={
          <RedirectIfAuthenticated>
            <Login />
          </RedirectIfAuthenticated>
        }
        path="/login"
      />
      <Route
        element={
          <RequireAuth>
            <Dashboard />
          </RequireAuth>
        }
        path="/dashboard"
      />
      <Route
        element={
          <RequireRole role="super_admin">
            <AdminLayout />
          </RequireRole>
        }
        path="/admin"
      >
        <Route element={<Navigate replace to="/admin/registrations" />} index />
        <Route element={<Registrations />} path="registrations" />
      </Route>
      <Route element={<NotFound />} path="*" />
    </Routes>
  )
}
