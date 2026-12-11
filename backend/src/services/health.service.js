const os = require('os');
const env = require('../config/env');
const { getDatabaseStatus } = require('../config/db');
const pkg = require('../../package.json');

function getHealthReport() {
  const database = getDatabaseStatus();
  const isHealthy = database.state === 'connected';

  return {
    status: isHealthy ? 'healthy' : 'degraded',
    service: pkg.name,
    version: pkg.version,
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    hostname: os.hostname(),
    database,
  };
}

module.exports = {
  getHealthReport,
};
