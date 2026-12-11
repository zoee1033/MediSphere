import api from './api';

export async function fetchAuthorizedPatients(search = '') {
  const response = await api.get('/clinical/patients', {
    params: search ? { search } : {},
  });
  return response.data;
}

export async function fetchPatientHistory(patientId) {
  const response = await api.get(`/clinical/patients/${patientId}/history`);
  return response.data;
}

export async function fetchConsultations() {
  const response = await api.get('/clinical/consultations');
  return response.data;
}

export async function createConsultation(payload) {
  const response = await api.post('/clinical/consultations', payload);
  return response.data;
}

export async function fetchPrescriptions() {
  const response = await api.get('/clinical/prescriptions');
  return response.data;
}

export async function createPrescription(payload) {
  const response = await api.post('/clinical/prescriptions', payload);
  return response.data;
}

export async function fetchLabReports() {
  const response = await api.get('/clinical/labs');
  return response.data;
}

export async function orderLabReport(payload) {
  const response = await api.post('/clinical/labs', payload);
  return response.data;
}

export async function updateLabResults(reportId, payload) {
  const response = await api.patch(`/clinical/labs/${reportId}/results`, payload);
  return response.data;
}

export async function reviewLabReport(reportId, payload) {
  const response = await api.patch(`/clinical/labs/${reportId}/review`, payload);
  return response.data;
}

export async function fetchBillingRecords() {
  const response = await api.get('/clinical/billing');
  return response.data;
}

export async function updateBillingStatus(consultationId, payload) {
  const response = await api.patch(`/clinical/billing/${consultationId}`, payload);
  return response.data;
}
