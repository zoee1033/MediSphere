const http = require('http');
const app = require('./app');
const env = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { initSocket } = require('./socket');

async function startServer() {
  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(
      `[MediSphere] Server listening on 0.0.0.0:${env.port} (${env.nodeEnv})`
    );
  });

  // Connect to MongoDB without blocking HTTP startup; /api/v1/health reports real DB state
  connectDatabase({ strict: false }).catch((err) => {
    console.error('[MediSphere] MongoDB connection error:', err.message);
  });

  const shutdown = async (signal) => {
    console.log(`[MediSphere] Received ${signal}. Shutting down cleanly...`);
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[MediSphere] Fatal startup error:', err);
  process.exit(1);
});
