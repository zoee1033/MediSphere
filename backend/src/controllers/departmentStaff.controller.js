const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const departmentStaffService = require('../services/departmentStaff.service');

const getDirectory = asyncHandler(async (req, res) => {
  const result = await departmentStaffService.listDepartmentStaff(
    req.query,
    req.user
  );
  return ApiResponse.ok(res, result, 'Department staff directory retrieved');
});

const getOverview = asyncHandler(async (req, res) => {
  const result = await departmentStaffService.listDepartmentStaff(
    req.query,
    req.user
  );
  return ApiResponse.ok(
    res,
    { department: result.department, stats: result.stats },
    'Department overview retrieved'
  );
});

const createDoctor = asyncHandler(async (req, res) => {
  const result = await departmentStaffService.onboardDoctor(req.body, req);
  return ApiResponse.created(
    res,
    result,
    'Doctor onboarded with initial login credentials'
  );
});

const createNurse = asyncHandler(async (req, res) => {
  const result = await departmentStaffService.onboardNurse(req.body, req);
  return ApiResponse.created(
    res,
    result,
    'Nurse onboarded with initial login credentials'
  );
});

const postResetCredentials = asyncHandler(async (req, res) => {
  const result = await departmentStaffService.resetStaffCredentials(
    req.params.userId,
    req
  );
  return ApiResponse.ok(
    res,
    result,
    'New temporary credentials generated for staff member'
  );
});

const patchStaffStatus = asyncHandler(async (req, res) => {
  const result = await departmentStaffService.updateDepartmentStaffStatus(
    req.params.userId,
    req.body,
    req
  );
  return ApiResponse.ok(
    res,
    result,
    `Staff account ${result.user.isActive ? 'activated' : 'deactivated'}`
  );
});

const patchStaffProfile = asyncHandler(async (req, res) => {
  const result = await departmentStaffService.updateDepartmentStaffProfile(
    req.params.userId,
    req.body,
    req
  );
  return ApiResponse.ok(res, result, 'Staff member updated');
});

module.exports = {
  getDirectory,
  getOverview,
  createDoctor,
  createNurse,
  postResetCredentials,
  patchStaffStatus,
  patchStaffProfile,
};
