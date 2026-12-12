import {
  UserRound,
  Stethoscope,
  HeartPulse,
  ClipboardList,
  Building2,
  ShieldCheck,
  LayoutDashboard,
  CalendarDays,
  FileText,
  Pill,
  FlaskConical,
  CreditCard,
  Clock,
  Bell,
  Users,
  BedDouble,
  BriefcaseMedical,
  BarChart3,
  Siren,
  Settings,
  ClipboardCheck,
  ArrowLeftRight,
  UserCog,
  CalendarClock,
  ListChecks,
  FileUp,
  KeyRound,
} from 'lucide-react';

export const ROLES = {
  PATIENT: 'patient',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  RECEPTIONIST: 'receptionist',
  DEPARTMENT_HEAD: 'department_head',
  ADMINISTRATOR: 'administrator',
};

export const ROLE_DEFINITIONS = [
  {
    id: ROLES.PATIENT,
    title: 'Patient',
    subtitle: 'Personal Care & Appointments',
    description:
      'Discover specialists, book and manage appointments, track queue position, and review records, prescriptions, and billing.',
    theme: 'patient',
    dashboardRoute: '/patient/dashboard',
    icon: UserRound,
    badge: 'Patient Portal',
    highlights: [
      'Doctor discovery & slot booking',
      'Live queue tracking & notifications',
      'Prescriptions, labs & billing status',
    ],
  },
  {
    id: ROLES.DOCTOR,
    title: 'Doctor',
    subtitle: 'Clinical Care & Consultations',
    description:
      'Manage daily consultation schedule, inspect authorized patient histories, issue prescriptions, and review lab diagnostics.',
    theme: 'patient',
    dashboardRoute: '/doctor/dashboard',
    icon: Stethoscope,
    badge: 'Clinical Portal',
    highlights: [
      'Schedule & appointment calendar',
      'Consultation & prescription creation',
      'Lab report review & completion',
    ],
  },
  {
    id: ROLES.NURSE,
    title: 'Nurse',
    subtitle: 'Ward & Bedside Coordination',
    description:
      'Monitor assigned wards and inpatient lists, update bed readiness, coordinate patient transfers, and track shift nursing tasks.',
    theme: 'patient',
    dashboardRoute: '/nurse/dashboard',
    icon: HeartPulse,
    badge: 'Ward Portal',
    highlights: [
      'Assigned ward & bed status updates',
      'Patient transfer workflow',
      'Nursing tasks & shift roster',
    ],
  },
  {
    id: ROLES.RECEPTIONIST,
    title: 'Receptionist',
    subtitle: 'Front Desk & Queue Triage',
    description:
      'Register new and walk-in patients, check in arriving visitors, generate queue tokens, and coordinate front-desk bookings.',
    theme: 'patient',
    dashboardRoute: '/receptionist/dashboard',
    icon: ClipboardList,
    badge: 'Front Desk',
    highlights: [
      'Walk-in & patient registration',
      'Patient check-in & queue tokens',
      'Appointment scheduling desk',
    ],
  },
  {
    id: ROLES.DEPARTMENT_HEAD,
    title: 'Department Head',
    subtitle: 'Department Staffing & Demand',
    description:
      'Oversee doctor and nurse availability, monitor department workload and appointment demand, and review staff schedules.',
    theme: 'admin',
    dashboardRoute: '/department-head/dashboard',
    icon: Building2,
    badge: 'Operations Lead',
    highlights: [
      'Doctor & nurse availability',
      'Department workload & demand',
      'Staff schedule review & reports',
    ],
  },
  {
    id: ROLES.ADMINISTRATOR,
    title: 'Administrator',
    subtitle: 'Hospital Command Center',
    description:
      'Direct hospital-wide capacity, patient flow, bed occupancy, workforce allocation, operation theatres, and scenario simulations.',
    theme: 'admin',
    dashboardRoute: '/admin/dashboard',
    icon: ShieldCheck,
    badge: 'Command Center',
    highlights: [
      'Hospital command center & analytics',
      'Bed, workforce & OT management',
      'Predictive forecasting & simulations',
    ],
  },
];

const NAV_BY_ROLE = {
  [ROLES.PATIENT]: [
    { label: 'Overview', to: '/patient/dashboard', icon: LayoutDashboard },
    { label: 'Find Doctors', to: '/patient/doctors', icon: Stethoscope },
    { label: 'Appointments', to: '/patient/appointments', icon: CalendarDays },
    { label: 'Queue Tracker', to: '/patient/queue', icon: Clock },
    { label: 'Health Records', to: '/patient/records', icon: FileText },
    { label: 'Patient Documents', to: '/patient/documents', icon: FileUp },
    { label: 'Prescriptions', to: '/patient/prescriptions', icon: Pill },
    { label: 'Lab Reports', to: '/patient/labs', icon: FlaskConical },
    { label: 'Billing', to: '/patient/billing', icon: CreditCard },
    { label: 'Notifications', to: '/patient/notifications', icon: Bell },
    { label: 'Profile & Security', to: '/profile', icon: UserCog },
  ],
  [ROLES.DOCTOR]: [
    { label: 'Doctor Dashboard', to: '/doctor/dashboard', icon: LayoutDashboard },
    { label: 'Schedule & Slots', to: '/doctor/schedule', icon: CalendarClock },
    { label: 'Appointments', to: '/doctor/appointments', icon: CalendarDays },
    { label: 'Patients & History', to: '/doctor/patients', icon: Users },
    { label: 'Consultations & Rx', to: '/doctor/consultations', icon: Pill },
    { label: 'Lab Review', to: '/doctor/labs', icon: FlaskConical },
    { label: 'Profile & Security', to: '/profile', icon: UserCog },
  ],
  [ROLES.NURSE]: [
    { label: 'Ward Dashboard', to: '/nurse/dashboard', icon: LayoutDashboard },
    { label: 'Ward & Bed Status', to: '/nurse/beds', icon: BedDouble },
    { label: 'Patient Transfers', to: '/nurse/transfers', icon: ArrowLeftRight },
    { label: 'Nursing Tasks', to: '/nurse/tasks', icon: ListChecks },
    { label: 'Patient Documents', to: '/nurse/documents', icon: FileUp },
    { label: 'Shift Roster', to: '/nurse/shifts', icon: Clock },
    { label: 'Profile & Security', to: '/profile', icon: UserCog },
  ],
  [ROLES.RECEPTIONIST]: [
    { label: 'Front Desk', to: '/receptionist/dashboard', icon: LayoutDashboard },
    { label: 'Check-In & Queue', to: '/receptionist/checkin', icon: Clock },
    { label: 'Walk-In Intake', to: '/receptionist/walkins', icon: UserRound },
    { label: 'Book Appointment', to: '/receptionist/appointments', icon: CalendarDays },
    { label: 'Billing Desk', to: '/receptionist/billing', icon: CreditCard },
    { label: 'Profile & Security', to: '/profile', icon: UserCog },
  ],
  [ROLES.DEPARTMENT_HEAD]: [
    { label: 'Department Overview', to: '/department-head/dashboard', icon: LayoutDashboard },
    { label: 'Manage Doctors', to: '/department-head/doctors', icon: Stethoscope },
    { label: 'Manage Nurses', to: '/department-head/nurses', icon: HeartPulse },
    { label: 'Staff Credentials', to: '/department-head/credentials', icon: KeyRound },
    { label: 'Staff Directory', to: '/department-head/directory', icon: Users },
    { label: 'Staff Availability', to: '/department-head/staff', icon: Clock },
    { label: 'Workload & Demand', to: '/department-head/workload', icon: BarChart3 },
    { label: 'Schedule Review', to: '/department-head/schedules', icon: CalendarDays },
    { label: 'Department Reports', to: '/department-head/reports', icon: ClipboardCheck },
    { label: 'Profile & Security', to: '/profile', icon: UserCog },
  ],
  [ROLES.ADMINISTRATOR]: [
    { label: 'Command Center', to: '/admin/dashboard', icon: LayoutDashboard },
    { label: 'Users & RBAC', to: '/admin/users', icon: Users },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: ClipboardCheck },
    { label: 'Patient Flow', to: '/admin/patient-flow', icon: ArrowLeftRight },
    { label: 'Bed Management', to: '/admin/beds', icon: BedDouble },
    { label: 'Workforce', to: '/admin/workforce', icon: Users },
    { label: 'Departments', to: '/admin/departments', icon: Building2 },
    { label: 'Operation Theatres', to: '/admin/theatres', icon: BriefcaseMedical },
    { label: 'Predictive Analytics', to: '/admin/analytics', icon: BarChart3 },
    { label: 'Emergency Simulation', to: '/admin/simulation', icon: Siren },
    { label: 'Operational Reports', to: '/admin/reports', icon: ClipboardCheck },
    { label: 'System Settings', to: '/admin/settings', icon: Settings },
    { label: 'Profile & Security', to: '/profile', icon: UserCog },
  ],
};

export function getRoleById(roleId) {
  return (
    ROLE_DEFINITIONS.find((role) => role.id === roleId) || ROLE_DEFINITIONS[0]
  );
}

export function getNavItemsForRole(roleId) {
  return NAV_BY_ROLE[roleId] || NAV_BY_ROLE[ROLES.PATIENT];
}
