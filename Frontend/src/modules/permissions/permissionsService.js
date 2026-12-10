
import api from '../../services/api'

// Get all available permissions
export const getAllPermissions = async () => {
  const response = await api.get('/auth/permissions')
  return response.data
}

// Get employees having user accounts
export const getEmployeesForPermissions = async (search = '') => {
  const response = await api.get('/employeepermissions/employees', {
    params: { search }
  })
  return response.data
}

// Get permissions assigned to a particular employee
export const getEmployeePermissions = async (userId) => {
  const response = await api.post('/employeepermissions/get', {
    userId: Number(userId)
  })
  return response.data
}

// Save employee permissions
export const saveEmployeePermissions = async (userId, permissionIds) => {
  const response = await api.post('/employeepermissions/save', {
    userId: Number(userId),
    permissionIds
  })
  return response.data
}
