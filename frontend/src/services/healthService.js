import api from './api';

/**
 * Fetches live backend API and MongoDB health status.
 * Note: /api/v1/health returns HTTP 503 with structured JSON when DB is disconnected.
 */
export async function fetchSystemHealth() {
  try {
    const response = await api.get('/health');
    return {
      reachable: true,
      httpStatus: response.status,
      ...response.data,
    };
  } catch (err) {
    const payload = err.raw?.response?.data;
    if (payload && payload.data) {
      return {
        reachable: true,
        httpStatus: err.status,
        ...payload,
      };
    }
    return {
      reachable: false,
      httpStatus: err.status || 0,
      success: false,
      message: err.message,
      data: {
        status: 'unreachable',
        database: { state: 'unknown', error: err.message },
      },
    };
  }
}
