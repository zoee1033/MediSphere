const Department = require('../models/Department.model');
const Doctor = require('../models/Doctor.model');
const ApiError = require('../utils/ApiError');
const { recordAuditLog } = require('./audit.service');

async function listDepartments({ includeInactive = false } = {}) {
  const filter = includeInactive ? {} : { isActive: true };
  const [departments, doctorCounts] = await Promise.all([
    Department.find(filter)
      .populate('headOfDepartment', 'fullName email')
      .sort({ name: 1 })
      .lean(),
    Doctor.aggregate([
      { $match: { department: { $ne: null } } },
      { $group: { _id: '$department', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(
    doctorCounts.map((item) => [String(item._id), item.count])
  );

  return departments.map((dept) => ({
    ...dept,
    doctorCount: countMap.get(String(dept._id)) || 0,
  }));
}

async function createDepartment(payload, req) {
  const existing = await Department.findOne({
    $or: [{ name: payload.name }, { code: payload.code.toUpperCase() }],
  });
  if (existing) {
    throw new ApiError(409, 'A department with this name or code already exists');
  }

  const department = await Department.create({
    ...payload,
    code: payload.code.toUpperCase(),
  });

  await recordAuditLog({
    req,
    action: 'DEPARTMENT_CREATED',
    resourceType: 'Department',
    resourceId: department._id,
    status: 'SUCCESS',
    metadata: { name: department.name, code: department.code },
  });

  return department.toJSON();
}

async function updateDepartment(id, payload, req) {
  const department = await Department.findById(id);
  if (!department) {
    throw new ApiError(404, 'Department not found');
  }

  if (payload.name !== undefined) department.name = payload.name;
  if (payload.code !== undefined) department.code = payload.code.toUpperCase();
  if (payload.description !== undefined)
    department.description = payload.description;
  if (payload.floor !== undefined) department.floor = payload.floor;
  if (payload.headOfDepartment !== undefined)
    department.headOfDepartment = payload.headOfDepartment;
  if (payload.isActive !== undefined) department.isActive = payload.isActive;

  await department.save();

  await recordAuditLog({
    req,
    action: 'DEPARTMENT_UPDATED',
    resourceType: 'Department',
    resourceId: department._id,
    status: 'SUCCESS',
    metadata: { updatedFields: Object.keys(payload) },
  });

  return department.toJSON();
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
};
