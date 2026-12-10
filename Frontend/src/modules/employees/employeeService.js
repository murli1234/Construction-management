
import api from '../../services/api'

// Get all employees
export const getAllEmployees = async (search = '') => {
  const response = await api.get('/Employees', {
    params: { search },
  })

  return response.data
}

// Get employee by ID
export const getEmployeeById = async (employeeId, fullName) => {
  const response = await api.post('/Employees/get', {
    employeeId,
    fullName,
  })

  return response.data
}

// Create employee
export const createEmployee = async (employeeData) => {
  const response = await api.post('/Employees/create', employeeData)

  return response.data
}

// Upload employee documents
export const uploadEmployeeFiles = async (
  employeeId,
  photoFile,
  passbookFile
) => {
  const formData = new FormData()

  formData.append('EmployeeId', employeeId)

  if (photoFile) {
    formData.append('PhotoFile', photoFile)
  }

  if (passbookFile) {
    formData.append('PassbookFile', passbookFile)
  }

  const response = await api.post(
    '/EmployeeFiles/upload',
    formData
  )

  return response.data
}

// Create employee login account
export const createEmployeeLogin = async (userData) => {
  const response = await api.post('/auth/create-user', userData)

  return response.data
}

// Update employee
export const updateEmployee = async (employeeData) => {
  const response = await api.post('/Employees/update', employeeData)

  return response.data
}

// Smart Delete employee
// Delete employee
export const deleteEmployee = async (employeeId, fullName) => {
  const response = await api.post('/Employees/delete', {
    employeeId: Number(employeeId),
    fullName: fullName
  })

  return response.data
}
