import api from '../../services/api'

// Get all labours
export const getAllLabours = async (search = '') => {
  const response = await api.get('/Labours', {
    params: { search },
  })

  return response.data
}

// Get labour by ID
export const getLabourById = async (labourId) => {
  const response = await api.post('/Labours/get', {
    labourId,
  })

  return response.data
}

// Register labour
export const createLabour = async (labourData) => {
  const response = await api.post('/Labours/create', labourData)

  return response.data
}

// Update labour
export const updateLabour = async (labourData) => {
  const response = await api.post('/Labours/update', labourData)

  return response.data
}

// Delete labour
export const deleteLabour = async (labourId) => {
  const response = await api.post('/Labours/delete', {
    labourId: Number(labourId),
  })

  return response.data
}