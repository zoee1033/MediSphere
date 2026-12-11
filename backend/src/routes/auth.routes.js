const express = require('express');
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const {
  authIpRateLimiter,
  loginFailedRateLimiter,
} = require('../middleware/rateLimit.middleware');
const {
  registerPatientSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} = require('../validators/auth.validator');

const router = express.Router();

router.post(
  '/register',
  authIpRateLimiter,
  validate(registerPatientSchema),
  authController.register
);
router.post(
  '/login',
  authIpRateLimiter,
  loginFailedRateLimiter,
  validate(loginSchema),
  authController.login
);

router.use(protect);
router.get('/me', authController.getMe);
router.patch('/me', validate(updateProfileSchema), authController.updateMe);
router.post(
  '/change-password',
  authIpRateLimiter,
  validate(changePasswordSchema),
  authController.changePassword
);
router.post('/logout', authController.logout);

module.exports = router;
