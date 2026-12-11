import api from './api';

export async function fetchCommandCenter() {
  const response = await api.get('/operations/command-center');
  return response.data;
}

export async function fetchBeds(params = {}) {
  const response = await api.get('/operations/beds', { params });
  return response.data;
}

export async function createBed(payload) {
  const response = await api.post('/operations/beds', payload);
  return response.data;
}

export async function updateBedStatus(bedId, payload) {
  const response = await api.patch(`/operations/beds/${bedId}/status`, payload);
  return response.data;
}

export async function fetchAdmissions(params = {}) {
  const response = await api.get('/operations/admissions', { params });
  return response.data;
}

export async function admitPatient(payload) {
  const response = await api.post('/operations/admissions', payload);
  return response.data;
}

export async function transferAdmission(admissionId, payload) {
  const response = await api.post(
    `/operations/admissions/${admissionId}/transfer`,
    payload
  );
  return response.data;
}

export async function dischargeAdmission(admissionId, payload = {}) {
  const response = await api.post(
    `/operations/admissions/${admissionId}/discharge`,
    payload
  );
  return response.data;
}

export async function addNursingTask(admissionId, payload) {
  const response = await api.post(
    `/operations/admissions/${admissionId}/tasks`,
    payload
  );
  return response.data;
}

export async function updateNursingTask(admissionId, taskId, payload) {
  const response = await api.patch(
    `/operations/admissions/${admissionId}/tasks/${taskId}`,
    payload
  );
  return response.data;
}

export async function fetchShifts(params = {}) {
  const response = await api.get('/operations/shifts', { params });
  return response.data;
}

export async function createShift(payload) {
  const response = await api.post('/operations/shifts', payload);
  return response.data;
}

export async function updateShiftStatus(shiftId, payload) {
  const response = await api.patch(`/operations/shifts/${shiftId}/status`, payload);
  return response.data;
}

export async function fetchOperationTheatres() {
  const response = await api.get('/operations/theatres');
  return response.data;
}

export async function createOperationTheatre(payload) {
  const response = await api.post('/operations/theatres', payload);
  return response.data;
}

export async function updateOperationTheatreStatus(otId, payload) {
  const response = await api.patch(`/operations/theatres/${otId}/status`, payload);
  return response.data;
}

export async function scheduleSurgery(otId, payload) {
  const response = await api.post(`/operations/theatres/${otId}/surgeries`, payload);
  return response.data;
}
