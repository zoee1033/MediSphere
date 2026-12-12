const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const authService = require('../services/auth.service');
const { recordAuditLog } = require('../services/audit.service');

const register = asyncHandler(async (req, res) => {
  const result = await authService.registerPatient(req.body, req);
  return ApiResponse.created(res, result, 'Patient account registered successfully');
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body, req);
  return ApiResponse.ok(res, result, 'Signed in successfully');
});

const getMe = asyncHandler(async (req, res) => {
  const result = await authService.getCurrentSession(req.user);
  return ApiResponse.ok(res, result, 'Current user session');
});

const updateMe = asyncHandler(async (req, res) => {
  const result = await authService.updateCurrentProfile(req.user, req.body, req);
  return ApiResponse.ok(res, result, 'Profile updated successfully');
});

const changePassword = asyncHandler(async (req, res) => {
  const session = await authService.changeUserPassword(req.user._id, req.body, req);
  return ApiResponse.ok(res, session, 'Password updated successfully');
});

const logout = asyncHandler(async (req, res) => {
  await recordAuditLog({
    req,
    actor: req.user._id,
    actorRole: req.user.role,
    action: 'AUTH_LOGOUT',
    resourceType: 'User',
    resourceId: req.user._id,
    status: 'SUCCESS',
  });
  return ApiResponse.ok(res, null, 'Logged out successfully');
});

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  changePassword,
  logout,
};
