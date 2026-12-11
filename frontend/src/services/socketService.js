import { io } from 'socket.io-client';
import { getStoredToken } from './api';

function resolveSocketUrl() {
  const configuredSocket = (import.meta.env.VITE_SOCKET_URL || '')
    .trim()
    .replace(/\/+$/, '');
  if (configuredSocket) {
    return configuredSocket;
  }

  const configuredApi = (
    import.meta.env.VITE_API_URL ||
    import.meta.env.VITE_API_BASE_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');
  if (configuredApi) {
    return configuredApi.replace(/\/api\/v1$/i, '').replace(/\/+$/, '');
  }

  if (import.meta.env.PROD) {
    console.error(
      '[MediSphere] Missing VITE_SOCKET_URL and VITE_API_URL in production environment.'
    );
    return undefined;
  }

  return 'http://localhost:5000';
}

const SOCKET_URL = resolveSocketUrl();

let socketInstance = null;

export function getSocket() {
  const token = getStoredToken();

  if (socketInstance && socketInstance.connected) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.auth = { token };
    socketInstance.connect();
    return socketInstance;
  }

  socketInstance = io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 1500,
  });

  return socketInstance;
}

export function disconnectSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}
