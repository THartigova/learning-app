import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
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

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/subjects/:id" element={<Workspace />} />
            <Route path="/mock-exams" element={<MockExams />} />
            <Route path="/settings" element={<Settings />} />
            <Route path='/timetable' element={<Timetable/>} />
            <Route path='/exams' element={<Exams/>} />
            <Route path='/planner' element={<Planner/>} />
            <Route path='/review' element={<Review/>} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}