const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const departmentsService = require('../services/departments.service');
const { ROLES } = require('../config/roles');

const getDepartments = asyncHandler(async (req, res) => {
  const includeInactive =
    req.user?.role === ROLES.ADMINISTRATOR &&
    req.query.includeInactive === 'true';
  const departments = await departmentsService.listDepartments({
    includeInactive,
  });
  return ApiResponse.ok(res, departments, 'Departments retrieved');
});

const createDepartment = asyncHandler(async (req, res) => {
  const dept = await departmentsService.createDepartment(req.body, req);
  return ApiResponse.created(res, dept, 'Department created successfully');
});

const updateDepartment = asyncHandler(async (req, res) => {
  const dept = await departmentsService.updateDepartment(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, dept, 'Department updated successfully');
});

module.exports = {
  getDepartments,
  createDepartment,
  updateDepartment,
};
