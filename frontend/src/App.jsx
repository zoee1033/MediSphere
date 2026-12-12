import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ROLES, getRoleById } from './config/roles';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PatientLayout } from './components/layout/PatientLayout';
import { AdminLayout } from './components/layout/AdminLayout';
import { RoleSelectionPage } from './pages/RoleSelectionPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { AdminAuditLogsPage } from './pages/AdminAuditLogsPage';
import { PatientDashboardPage } from './pages/dashboards/PatientDashboardPage';
import { DoctorDashboardPage } from './pages/dashboards/DoctorDashboardPage';
import { NurseDashboardPage } from './pages/dashboards/NurseDashboardPage';
import { ReceptionistDashboardPage } from './pages/dashboards/ReceptionistDashboardPage';
import { DepartmentHeadDashboardPage } from './pages/dashboards/DepartmentHeadDashboardPage';
import { AdminDashboardPage } from './pages/dashboards/AdminDashboardPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PatientDoctorsPage } from './pages/patient/PatientDoctorsPage';
import { PatientAppointmentsPage } from './pages/patient/PatientAppointmentsPage';
import { DoctorSchedulePage } from './pages/doctor/DoctorSchedulePage';
import { DoctorAppointmentsPage } from './pages/doctor/DoctorAppointmentsPage';
import { ReceptionistAppointmentsPage } from './pages/receptionist/ReceptionistAppointmentsPage';
import { AdminDepartmentsPage } from './pages/admin/AdminDepartmentsPage';
import { PatientQueuePage } from './pages/patient/PatientQueuePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ReceptionistCheckInPage } from './pages/receptionist/ReceptionistCheckInPage';
import { ReceptionistWalkInPage } from './pages/receptionist/ReceptionistWalkInPage';
import { ReceptionistBillingPage } from './pages/receptionist/ReceptionistBillingPage';
import { AdminPatientFlowPage } from './pages/admin/AdminPatientFlowPage';
import { DoctorPatientsPage } from './pages/doctor/DoctorPatientsPage';
import { DoctorConsultationsPage } from './pages/doctor/DoctorConsultationsPage';
import { DoctorLabsPage } from './pages/doctor/DoctorLabsPage';
import { PatientRecordsPage } from './pages/patient/PatientRecordsPage';
import { PatientPrescriptionsPage } from './pages/patient/PatientPrescriptionsPage';
import { PatientLabsPage } from './pages/patient/PatientLabsPage';
import { PatientBillingPage } from './pages/patient/PatientBillingPage';
import { NurseBedsPage } from './pages/nurse/NurseBedsPage';
import { NurseTransfersPage } from './pages/nurse/NurseTransfersPage';
import { NurseTasksPage } from './pages/nurse/NurseTasksPage';
import { NurseShiftsPage } from './pages/nurse/NurseShiftsPage';
import { NurseDocumentsPage } from './pages/nurse/NurseDocumentsPage';
import { PatientDocumentsPage } from './pages/patient/PatientDocumentsPage';
import { AdminBedsPage } from './pages/admin/AdminBedsPage';
import { AdminWorkforcePage } from './pages/admin/AdminWorkforcePage';
import { AdminTheatresPage } from './pages/admin/AdminTheatresPage';
import { DepartmentHeadStaffPage } from './pages/departmentHead/DepartmentHeadStaffPage';
import { DepartmentHeadWorkloadPage } from './pages/departmentHead/DepartmentHeadWorkloadPage';
import { DepartmentHeadDoctorsPage } from './pages/departmentHead/DepartmentHeadDoctorsPage';
import { DepartmentHeadNursesPage } from './pages/departmentHead/DepartmentHeadNursesPage';
import { DepartmentHeadCredentialsPage } from './pages/departmentHead/DepartmentHeadCredentialsPage';
import { DepartmentHeadDirectoryPage } from './pages/departmentHead/DepartmentHeadDirectoryPage';
import { ForcePasswordChangePage } from './pages/ForcePasswordChangePage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminSimulationPage } from './pages/admin/AdminSimulationPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage';

function ProfileLayoutSwitch() {
  const { user } = useAuth();
  const roleDef = getRoleById(user?.role);
  return roleDef.theme === 'admin' ? <AdminLayout /> : <PatientLayout />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/select-role" replace />} />
          <Route path="/select-role" element={<RoleSelectionPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/force-password-change"
            element={
              <ProtectedRoute allowTempPassword>
                <ForcePasswordChangePage />
              </ProtectedRoute>
            }
          />

          {/* Shared Authenticated Profile & Security */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfileLayoutSwitch />
              </ProtectedRoute>
            }
          >
            <Route index element={<ProfilePage />} />
          </Route>

          {/* 1. Patient Portal */}
          <Route
            path="/patient"
            element={
              <ProtectedRoute allowedRoles={[ROLES.PATIENT]}>
                <PatientLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<PatientDashboardPage />} />
            <Route path="doctors" element={<PatientDoctorsPage />} />
            <Route path="appointments" element={<PatientAppointmentsPage />} />
            <Route path="queue" element={<PatientQueuePage />} />
            <Route path="records" element={<PatientRecordsPage />} />
            <Route path="documents" element={<PatientDocumentsPage />} />
            <Route
              path="prescriptions"
              element={<PatientPrescriptionsPage />}
            />
            <Route path="labs" element={<PatientLabsPage />} />
            <Route path="billing" element={<PatientBillingPage />} />
            <Route
              path="notifications"
              element={<NotificationsPage />}
            />
          </Route>

          {/* 2. Doctor Portal */}
          <Route
            path="/doctor"
            element={
              <ProtectedRoute allowedRoles={[ROLES.DOCTOR]}>
                <PatientLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DoctorDashboardPage />} />
            <Route path="schedule" element={<DoctorSchedulePage />} />
            <Route path="appointments" element={<DoctorAppointmentsPage />} />
            <Route path="patients" element={<DoctorPatientsPage />} />
            <Route
              path="consultations"
              element={<DoctorConsultationsPage />}
            />
            <Route path="labs" element={<DoctorLabsPage />} />
          </Route>

          {/* 3. Nurse Portal */}
          <Route
            path="/nurse"
            element={
              <ProtectedRoute allowedRoles={[ROLES.NURSE]}>
                <PatientLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<NurseDashboardPage />} />
            <Route path="beds" element={<NurseBedsPage />} />
            <Route path="transfers" element={<NurseTransfersPage />} />
            <Route path="tasks" element={<NurseTasksPage />} />
            <Route path="documents" element={<NurseDocumentsPage />} />
            <Route path="shifts" element={<NurseShiftsPage />} />
          </Route>

          {/* 4. Receptionist Portal */}
          <Route
            path="/receptionist"
            element={
              <ProtectedRoute allowedRoles={[ROLES.RECEPTIONIST]}>
                <PatientLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<ReceptionistDashboardPage />} />
            <Route path="checkin" element={<ReceptionistCheckInPage />} />
            <Route path="walkins" element={<ReceptionistWalkInPage />} />
            <Route
              path="appointments"
              element={<ReceptionistAppointmentsPage />}
            />
            <Route path="billing" element={<ReceptionistBillingPage />} />
          </Route>

          {/* 5. Department Head Portal */}
          <Route
            path="/department-head"
            element={
              <ProtectedRoute allowedRoles={[ROLES.DEPARTMENT_HEAD]}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<DepartmentHeadDashboardPage />} />
            <Route path="doctors" element={<DepartmentHeadDoctorsPage />} />
            <Route path="nurses" element={<DepartmentHeadNursesPage />} />
            <Route path="credentials" element={<DepartmentHeadCredentialsPage />} />
            <Route path="directory" element={<DepartmentHeadDirectoryPage />} />
            <Route path="staff" element={<DepartmentHeadStaffPage />} />
            <Route path="workload" element={<DepartmentHeadWorkloadPage />} />
            <Route path="schedules" element={<AdminWorkforcePage />} />
            <Route path="reports" element={<AdminReportsPage />} />
          </Route>

          {/* 6. Administrator Command Center */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={[ROLES.ADMINISTRATOR]}>
                <AdminLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboardPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="audit-logs" element={<AdminAuditLogsPage />} />
            <Route path="patient-flow" element={<AdminPatientFlowPage />} />
            <Route path="beds" element={<AdminBedsPage />} />
            <Route path="workforce" element={<AdminWorkforcePage />} />
            <Route path="departments" element={<AdminDepartmentsPage />} />
            <Route path="theatres" element={<AdminTheatresPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="simulation" element={<AdminSimulationPage />} />
            <Route path="reports" element={<AdminReportsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
