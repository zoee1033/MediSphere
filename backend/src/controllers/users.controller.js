const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const usersService = require('../services/users.service');
const auditService = require('../services/audit.service');

const getUsers = asyncHandler(async (req, res) => {
  const result = await usersService.listUsers(req.query, req.user);
  return ApiResponse.ok(res, result.items, 'Users retrieved', result.meta);
});

const getUserById = asyncHandler(async (req, res) => {
  const result = await usersService.getUserDetailsById(req.params.id, req.user);
  return ApiResponse.ok(res, result, 'User details retrieved');
});

const createUser = asyncHandler(async (req, res) => {
  const result = await usersService.createUserByAdmin(req.body, req);
  return ApiResponse.created(res, result, 'User account created successfully');
});

const updateUser = asyncHandler(async (req, res) => {
  const result = await usersService.updateUserByAdmin(req.params.id, req.body, req);
  return ApiResponse.ok(res, result, 'User updated successfully');
});

const patchUserStatus = asyncHandler(async (req, res) => {
  const user = await usersService.updateUserStatus(req.params.id, req.body, req);
  return ApiResponse.ok(
    res,
    user,
    `User ${user.isActive ? 'activated' : 'deactivated'} successfully`
  );
});

const getDepartments = asyncHandler(async (req, res) => {
  const departments = await usersService.listDepartments();
  return ApiResponse.ok(res, departments, 'Departments retrieved');
});

const getAuditLogs = asyncHandler(async (req, res) => {
  const result = await auditService.listAuditLogs(req.query);
  return ApiResponse.ok(res, result.items, 'Audit logs retrieved', result.meta);
});

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  patchUserStatus,
  getDepartments,
  getAuditLogs,
};
