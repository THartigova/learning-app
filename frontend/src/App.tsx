import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import StudyPlanner from './pages/StudyPlanner'
import Subjects from './pages/Subjects'
import Workspace from './pages/Workspace'
import Settings from './pages/Settings'
import MockExams from './pages/MockExams'
import Login from './pages/Login'
import Timetable from './pages/Timetable'
import { AuthProvider } from './services/AuthContext'
import Exams from './pages/Exams'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/planner" element={<StudyPlanner />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/subjects/:id" element={<Workspace />} />
            <Route path="/mock-exams" element={<MockExams />} />
            <Route path="/settings" element={<Settings />} />
            <Route path='/timetable' element={<Timetable/>} />
            <Route path='/exams' element={<Exams/>} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}