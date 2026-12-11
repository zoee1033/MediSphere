const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const { getHealthReport } = require('../services/health.service');

const getHealth = asyncHandler(async (req, res) => {
  const report = getHealthReport();
  const statusCode = report.status === 'healthy' ? 200 : 503;

  return res.status(statusCode).json(
    new ApiResponse({
      success: report.status === 'healthy',
      message:
        report.status === 'healthy'
          ? 'MediSphere API and database are healthy'
          : 'MediSphere API is running; database connection degraded',
      data: report,
    })
  );
});

module.exports = {
  getHealth,
};
