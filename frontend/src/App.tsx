import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Dashboard from './pages/Dashboard'
import Subjects from './pages/Subjects'
import Workspace from './pages/Workspace'
import Settings from './pages/Settings'
import MockExams from './pages/MockExams'
import Login from './pages/Login'
import Timetable from './pages/Timetable'
import { AuthProvider } from './services/AuthContext'
import Exams from './pages/Exams'
import Planner from './pages/Planner'
import Review from './pages/Review'
import Feynman from './pages/Feynman'
import Mock from './pages/MockExams'
import Pomodoro from './pages/Pomodoro'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/subjects/:id" element={<Workspace />} />
            <Route path="/mock-exams" element={<MockExams />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/timetable" element={<Timetable />} />
            <Route path="/exams" element={<Exams />} />
            <Route path="/planner" element={<Planner />} />
            <Route path="/review" element={<Review />} />
            <Route path="/feynman" element={<Feynman />} />
            <Route path="/mock" element={<Mock />} />
            <Route path="/pomodoro" element={<Pomodoro />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}