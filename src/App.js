import './App.css';
import { Container } from '@mui/material';
import { Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import RequireAuth from './components/RequireAuth';

const Home = lazy(() => import('./pages/Home'));
const AdminLogin = lazy(() => import('./pages/AdminLogin'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const CreateTest = lazy(() => import('./pages/CreateTest'));
const TestResults = lazy(() => import('./pages/TestResults')); // placeholder
const TestRunner = lazy(() => import('./pages/TestRunner'));
const TestResultsDetail = lazy(() => import('./pages/TestResultsDetail'));
const SubmissionDetail = lazy(() => import('./pages/SubmissionDetail'));

function App() {
  return (
    <div>
      <Container maxWidth={false} disableGutters>
        <Suspense fallback={<div style={{ padding: 24 }}>Yükleniyor…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/t/:testId" element={<TestRunner />} />
            <Route path="/admin-login" element={<AdminLogin />} />
            <Route
              path="/admin-panel"
              element={
                <RequireAuth>
                  <AdminPanel />
                </RequireAuth>
              }
            />
            <Route
              path="/admin-panel/create-test"
              element={
                <RequireAuth>
                  <CreateTest />
                </RequireAuth>
              }
            />
            <Route
              path="/admin-panel/test-results"
              element={
                <RequireAuth>
                  <TestResults />
                </RequireAuth>
              }
            />
            <Route
              path="/admin-panel/test-results/:testId"
              element={
                <RequireAuth>
                  <TestResultsDetail />
                </RequireAuth>
              }
            />
            <Route
              path="/admin-panel/test-results/:testId/submissions/:subId"
              element={
                <RequireAuth>
                  <SubmissionDetail />
                </RequireAuth>
              }
            />
          </Routes>
        </Suspense>
      </Container>
    </div>
  );
}

export default App;