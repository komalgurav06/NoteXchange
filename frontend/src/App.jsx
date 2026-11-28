import { Navigate, Route, Routes } from 'react-router-dom'
import RedirectIfAuthenticated from './components/RedirectIfAuthenticated'
import RequireAuth from './components/RequireAuth'
import RequireRole from './components/RequireRole'
import AdminLayout from './layouts/AdminLayout'
import AppLayout from './layouts/AppLayout'
import Dashboard from './pages/Dashboard'
import Home from './pages/Home'
import Leaderboard from './pages/Leaderboard'
import Login from './pages/Login'
import MyProgress from './pages/MyProgress'
import NotFound from './pages/NotFound'
import NotificationsPage from './pages/NotificationsPage'
import Register from './pages/Register'
import Registrations from './pages/admin/Registrations'
import Subjects from './pages/admin/Subjects'
import EditNote from './pages/notes/EditNote'
import RequestDetail from './pages/requests/RequestDetail'
import RequestsBoard from './pages/requests/RequestsBoard'
import MyNotes from './pages/notes/MyNotes'
import NoteDetail from './pages/notes/NoteDetail'
import NotesFeed from './pages/notes/NotesFeed'
import UploadNote from './pages/notes/UploadNote'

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
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route element={<Dashboard />} path="/dashboard" />
        <Route element={<NotesFeed />} path="/notes" />
        <Route element={<UploadNote />} path="/notes/new" />
        <Route element={<NoteDetail />} path="/notes/:id" />
        <Route element={<EditNote />} path="/notes/:id/edit" />
        <Route element={<MyNotes />} path="/my-notes" />
        <Route element={<RequestsBoard />} path="/requests" />
        <Route element={<RequestDetail />} path="/requests/:id" />
        <Route element={<Leaderboard />} path="/leaderboard" />
        <Route element={<MyProgress />} path="/my-progress" />
        <Route element={<NotificationsPage />} path="/notifications" />
      </Route>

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
        <Route element={<Subjects />} path="subjects" />
      </Route>

      <Route element={<NotFound />} path="*" />
    </Routes>
  )
}
