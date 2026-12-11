import api from './api';

export const DOCUMENT_TYPE_OPTIONS = [
  { value: 'PRESCRIPTION', label: 'Prescription' },
  { value: 'LAB_REPORT', label: 'Laboratory Report' },
  { value: 'XRAY_REPORT', label: 'X-Ray Report' },
  { value: 'SCAN_IMAGING', label: 'Scan / Imaging Report' },
  { value: 'DISCHARGE_SUMMARY', label: 'Discharge Summary' },
  { value: 'OTHER', label: 'Other Medical Document' },
];

export async function searchPatientsForDocuments(search = '') {
  const response = await api.get('/documents/patients/search', {
    params: { search, limit: 20 },
  });
  return response.data;
}

export async function fetchPatientEncounterContext(patientId) {
  const response = await api.get(`/documents/patients/${patientId}/context`);
  return response.data;
}

export async function fetchPatientDocuments(params = {}) {
  const response = await api.get('/documents', { params });
  return response.data;
}

export async function uploadPatientDocument(formData) {
  const response = await api.post('/documents', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
}

export async function verifyPatientDocument(id, payload = {}) {
  const response = await api.patch(`/documents/${id}/verify`, payload);
  return response.data;
}

export async function openAuthorizedDocumentFile(
  documentId,
  fileName = 'document',
  download = false
) {
  const response = await api.get(`/documents/${documentId}/file`, {
    params: { disposition: download ? 'attachment' : 'inline' },
    responseType: 'blob',
  });
  const blobUrl = URL.createObjectURL(response.data);
  if (download) {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  } else {
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  }
}
