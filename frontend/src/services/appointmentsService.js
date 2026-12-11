import api from './api';

export async function fetchDepartmentsList(includeInactive = false) {
  const response = await api.get('/departments', {
    params: includeInactive ? { includeInactive: 'true' } : {},
  });
  return response.data;
}

export async function createDepartment(payload) {
  const response = await api.post('/departments', payload);
  return response.data;
}

export async function updateDepartment(id, payload) {
  const response = await api.patch(`/departments/${id}`, payload);
  return response.data;
}

export async function fetchDoctors(params = {}) {
  const response = await api.get('/doctors', { params });
  return response.data;
}

export async function fetchDoctorSlots(doctorId, date) {
  const response = await api.get(`/doctors/${doctorId}/slots`, {
    params: { date },
  });
  return response.data;
}

export async function fetchMyDoctorSchedule() {
  const response = await api.get('/doctors/me/schedule');
  return response.data;
}

export async function updateMyDoctorSchedule(payload) {
  const response = await api.put('/doctors/me/schedule', payload);
  return response.data;
}

export async function fetchAppointments(params = {}) {
  const response = await api.get('/appointments', { params });
  return response.data;
}

export async function createAppointment(payload) {
  const response = await api.post('/appointments', payload);
  return response.data;
}

export async function rescheduleAppointment(id, payload) {
  const response = await api.patch(`/appointments/${id}/reschedule`, payload);
  return response.data;
}

export async function cancelAppointment(id, payload) {
  const response = await api.patch(`/appointments/${id}/cancel`, payload);
  return response.data;
}

export async function updateAppointmentStatus(id, payload) {
  const response = await api.patch(`/appointments/${id}/status`, payload);
  return response.data;
}

export async function searchPatients(search = '') {
  const response = await api.get('/appointments/patients/search', {
    params: { search, limit: 20 },
  });
  return response.data;
}

export async function issueAppointmentQrPass(appointmentId) {
  const response = await api.post(`/appointments/${appointmentId}/qr`);
  if (response.data?.data?.qrCheckInToken) {
    cacheQrToken(appointmentId, response.data.data.qrCheckInToken);
  }
  return response.data;
}

const QR_CACHE_PREFIX = 'medisphere_qr_';

export function cacheQrToken(appointmentId, rawToken) {
  if (!appointmentId || !rawToken) return;
  try {
    sessionStorage.setItem(`${QR_CACHE_PREFIX}${appointmentId}`, rawToken);
  } catch {
    // Ignore storage quota errors
  }
}

export function getCachedQrToken(appointmentId) {
  if (!appointmentId) return null;
  try {
    return sessionStorage.getItem(`${QR_CACHE_PREFIX}${appointmentId}`);
  } catch {
    return null;
  }
}
