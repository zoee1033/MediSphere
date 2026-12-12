import api from './api';

export async function fetchUsers(params = {}) {
  const response = await api.get('/users', { params });
  return response.data;
}

export async function createUser(payload) {
  const response = await api.post('/users', payload);
  return response.data;
}

export async function updateUser(userId, payload) {
  const response = await api.patch(`/users/${userId}`, payload);
  return response.data;
}

export async function updateUserStatus(userId, payload) {
  const response = await api.patch(`/users/${userId}/status`, payload);
  return response.data;
}

export async function fetchDepartments() {
  const response = await api.get('/users/departments');
  return response.data;
}

export async function fetchAuditLogs(params = {}) {
  const response = await api.get('/audit-logs', { params });
  return response.data;
}
