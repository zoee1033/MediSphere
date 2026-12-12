import api from './api';

export async function fetchDepartmentOverview(params = {}) {
  const response = await api.get('/department-staff/overview', { params });
  return response.data;
}

export async function fetchDepartmentStaffDirectory(params = {}) {
  const response = await api.get('/department-staff', { params });
  return response.data;
}

export async function onboardDepartmentDoctor(payload) {
  const response = await api.post('/department-staff/doctors', payload);
  return response.data;
}

export async function onboardDepartmentNurse(payload) {
  const response = await api.post('/department-staff/nurses', payload);
  return response.data;
}

export async function resetDepartmentStaffCredentials(userId) {
  const response = await api.post(
    `/department-staff/${userId}/reset-credentials`
  );
  return response.data;
}

export async function updateDepartmentStaffStatus(userId, payload) {
  const response = await api.patch(`/department-staff/${userId}/status`, payload);
  return response.data;
}

export async function updateDepartmentStaffProfile(userId, payload) {
  const response = await api.patch(`/department-staff/${userId}`, payload);
  return response.data;
}
