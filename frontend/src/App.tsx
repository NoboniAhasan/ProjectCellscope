import { Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { ProtectedRoute } from './routes/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ExperimentsPage from './pages/ExperimentsPage';
import ReportsPage from './pages/ReportsPage';
import PipelineLabPage from './pages/PipelineLabPage';
import ExperimentPipelinePage from './pages/ExperimentPipelinePage';
import ProjectPage from './pages/ProjectPage';
import ExperimentPage from './pages/ExperimentPage';
import ResultsPage from './pages/ResultsPage';
import ComparePage from './pages/ComparePage';
import ReviewsPage from './pages/ReviewsPage';
import ReviewDetailPage from './pages/ReviewDetailPage';
import NotFoundPage from './pages/NotFoundPage';

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/lab" element={<PipelineLabPage />} />
        <Route path="/project" element={<ProjectPage />} />

        <Route element={<ProtectedRoute roles={['researcher']} />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/experiments" element={<ExperimentsPage />} />
          <Route path="/experiments/:id" element={<ExperimentPage />} />
          <Route path="/experiments/:id/lab" element={<ExperimentPipelinePage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/experiments/:id/runs/:runId" element={<ResultsPage />} />
          <Route path="/compare" element={<ComparePage />} />
        </Route>

        <Route element={<ProtectedRoute roles={['researcher', 'reviewer']} />}>
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/reviews/:id" element={<ReviewDetailPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
