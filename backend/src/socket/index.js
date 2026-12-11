const { Server } = require('socket.io');
const corsOptions = require('../config/cors');
const { verifyAccessToken } = require('../utils/jwt');

let ioInstance = null;

function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: corsOptions.origin,
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

    if (!token) {
      return next();
    }

    try {
      const decoded = verifyAccessToken(token);
      socket.user = decoded;
    } catch {
      // Allow anonymous socket only for basic ping, without privileged rooms
      socket.user = null;
    }
    return next();
  });

  ioInstance.on('connection', (socket) => {
    if (socket.user?.sub) {
      socket.join(`user:${socket.user.sub}`);
      if (socket.user.role) {
        socket.join(`role:${socket.user.role}`);
      }
    }

    socket.on('queue:subscribe', ({ departmentId, doctorId } = {}) => {
      if (!socket.user) return;
      if (departmentId) socket.join(`queue:department:${departmentId}`);
      if (doctorId) socket.join(`queue:doctor:${doctorId}`);
    });

    socket.on('system:ping', (ack) => {
      if (typeof ack === 'function') {
        ack({
          ok: true,
          authenticated: Boolean(socket.user),
          timestamp: new Date().toISOString(),
        });
      }
    });

    socket.on('disconnect', () => {});
  });

  return ioInstance;
}

function getIO() {
  if (!ioInstance) {
    throw new Error('Socket.IO has not been initialized');
  }
  return ioInstance;
}

function safeEmitToRoom(room, eventName, payload) {
  try {
    const io = getIO();
    io.to(room).emit(eventName, payload);
  } catch {
    // Ignore when Socket.IO is not initialized
  }
}

function safeBroadcast(eventName, payload) {
  try {
    const io = getIO();
    io.emit(eventName, payload);
  } catch {
    // Ignore when Socket.IO is not initialized
  }
}

module.exports = {
  initSocket,
  getIO,
  safeEmitToRoom,
  safeBroadcast,
};
