import api from './api';

export async function fetchQueueSnapshot(params = {}) {
  const response = await api.get('/queue', { params });
  return response.data;
}

export async function checkInAppointment(appointmentId, payload = {}) {
  const response = await api.post(`/queue/check-in/${appointmentId}`, payload);
  return response.data;
}

export async function registerWalkIn(payload) {
  const response = await api.post('/queue/walk-ins', payload);
  return response.data;
}

export async function updateQueueTokenStatus(tokenId, payload) {
  const response = await api.patch(`/queue/${tokenId}/status`, payload);
  return response.data;
}

export async function fetchNotifications(params = {}) {
  const response = await api.get('/notifications', { params });
  return response.data;
}

export async function markNotificationRead(id) {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data;
}

export async function markAllNotificationsRead() {
  const response = await api.patch('/notifications/read-all');
  return response.data;
}

export async function validateQrCheckIn(qrToken) {
  const response = await api.post('/queue/qr/validate', { qrToken });
  return response.data;
}

export async function confirmQrCheckIn(payload) {
  const response = await api.post('/queue/qr/check-in', payload);
  return response.data;
}

export async function registerEmergencyCase(payload) {
  const response = await api.post('/queue/emergency', payload);
  return response.data;
}

export async function fetchEmergencyCases(params = {}) {
  const response = await api.get('/queue/emergency', { params });
  return response.data;
}

export async function updateEmergencyCaseStatus(id, payload) {
  const response = await api.patch(`/queue/emergency/${id}/status`, payload);
  return response.data;
}
