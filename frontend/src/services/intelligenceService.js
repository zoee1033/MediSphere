import api from './api';

export async function fetchPredictiveOverview(horizonHours = 48) {
  const response = await api.get('/intelligence/overview', {
    params: { horizonHours },
  });
  return response.data;
}

export async function generateRecommendations() {
  const response = await api.post('/intelligence/recommendations/generate');
  return response.data;
}

export async function reviewRecommendation(id, payload) {
  const response = await api.patch(
    `/intelligence/recommendations/${id}/review`,
    payload
  );
  return response.data;
}

export async function runEmergencySimulation(payload) {
  const response = await api.post('/intelligence/simulations', payload);
  return response.data;
}

export async function fetchOperationalReports() {
  const response = await api.get('/intelligence/reports');
  return response.data;
}

export async function fetchSystemSettings() {
  const response = await api.get('/intelligence/settings');
  return response.data;
}

export async function updateSystemSettings(payload) {
  const response = await api.patch('/intelligence/settings', payload);
  return response.data;
}
