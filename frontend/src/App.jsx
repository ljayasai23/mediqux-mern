import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';

import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import Doctors from './pages/Doctors';
import Appointments from './pages/Appointments';
import Institutions from './pages/Institutions';
import Medications from './pages/Medications';
import Prescriptions from './pages/Prescriptions';
import Conditions from './pages/Conditions';
import LabReports from './pages/LabReports';
import DiagnosticStudies from './pages/DiagnosticStudies';
import AuditLogs from './pages/AuditLogs';
import Users from './pages/Users';
import AiAssistant from './pages/AiAssistant';

function WithLayout({ children, allowedRoles }) {
  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            path="/"
            element={
              <WithLayout>
                <Dashboard />
              </WithLayout>
            }
          />
          <Route
            path="/patients"
            element={
              <WithLayout allowedRoles={['admin', 'doctor']}>
                <Patients />
              </WithLayout>
            }
          />
          <Route
            path="/doctors"
            element={
              <WithLayout allowedRoles={['admin', 'doctor']}>
                <Doctors />
              </WithLayout>
            }
          />
          <Route
            path="/institutions"
            element={
              <WithLayout allowedRoles={['admin']}>
                <Institutions />
              </WithLayout>
            }
          />
          <Route
            path="/appointments"
            element={
              <WithLayout>
                <Appointments />
              </WithLayout>
            }
          />
          <Route
            path="/conditions"
            element={
              <WithLayout allowedRoles={['admin', 'doctor']}>
                <Conditions />
              </WithLayout>
            }
          />
          <Route
            path="/medications"
            element={
              <WithLayout allowedRoles={['admin', 'doctor']}>
                <Medications />
              </WithLayout>
            }
          />
          <Route
            path="/prescriptions"
            element={
              <WithLayout>
                <Prescriptions />
              </WithLayout>
            }
          />
          <Route
            path="/lab-reports"
            element={
              <WithLayout>
                <LabReports />
              </WithLayout>
            }
          />
          <Route
            path="/diagnostic-studies"
            element={
              <WithLayout allowedRoles={['admin', 'doctor']}>
                <DiagnosticStudies />
              </WithLayout>
            }
          />
          <Route
            path="/ai-assistant"
            element={
              <WithLayout>
                <AiAssistant />
              </WithLayout>
            }
          />
          <Route
            path="/users"
            element={
              <WithLayout allowedRoles={['admin']}>
                <Users />
              </WithLayout>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <WithLayout allowedRoles={['admin']}>
                <AuditLogs />
              </WithLayout>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
