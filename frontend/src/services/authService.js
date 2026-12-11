import api from './api';

export async function loginRequest(credentials) {
  const response = await api.post('/auth/login', credentials);
  return response.data;
}

export async function registerPatientRequest(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}

export async function fetchMeRequest() {
  const response = await api.get('/auth/me');
  return response.data;
}

export async function updateMeRequest(payload) {
  const response = await api.patch('/auth/me', payload);
  return response.data;
}

export async function changePasswordRequest(payload) {
  const response = await api.post('/auth/change-password', payload);
  return response.data;
}

export async function logoutRequest() {
  const response = await api.post('/auth/logout');
  return response.data;
}
