const express = require('express');
const { z } = require('zod');
const intelligenceController = require('../controllers/intelligence.controller');
const { protect, authorize } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { ROLES } = require('../config/roles');
const { objectIdSchema } = require('../validators/common.validator');
const {
  forecastQuerySchema,
  simulationSchema,
  reviewRecommendationSchema,
  updateSettingsSchema,
} = require('../validators/intelligence.validator');

const router = express.Router();
const idParam = z.object({ id: objectIdSchema });

router.use(protect);

router.get(
  '/overview',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  validate(forecastQuerySchema, 'query'),
  intelligenceController.getOverview
);

router.post(
  '/recommendations/generate',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  intelligenceController.generateRecommendations
);

router.patch(
  '/recommendations/:id/review',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  validate(idParam, 'params'),
  validate(reviewRecommendationSchema),
  intelligenceController.reviewRecommendation
);

router.post(
  '/simulations',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  validate(simulationSchema),
  intelligenceController.runSimulation
);

router.get(
  '/reports',
  authorize(ROLES.ADMINISTRATOR, ROLES.DEPARTMENT_HEAD),
  intelligenceController.getReports
);

router.get(
  '/settings',
  authorize(ROLES.ADMINISTRATOR),
  intelligenceController.getSettings
);

router.patch(
  '/settings',
  authorize(ROLES.ADMINISTRATOR),
  validate(updateSettingsSchema),
  intelligenceController.updateSettings
);

module.exports = router;
