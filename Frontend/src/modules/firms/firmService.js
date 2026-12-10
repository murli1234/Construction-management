import api from '../../services/api'

// Get all firms
export const getAllFirms = async (search = '') => {
  const response = await api.get('/Firms', {
    params: { search },
  })

  return response.data
}

// Get firm by ID
export const getFirmById = async (firmId) => {
  const response = await api.post('/Firms/get', {
    firmId,
    firmName: 'lookup',
  })

  return response.data
}

// Create firm
export const createFirm = async (firmData) => {
  const response = await api.post('/Firms/create', firmData)

  return response.data
}

// Update firm
export const updateFirm = async (firmData) => {
  const response = await api.post('/Firms/update', firmData)

  return response.data
}

// Delete firm
export const deleteFirm = async (firmId, firmName) => {
  const response = await api.post('/Firms/delete', {
    firmId: Number(firmId),
    firmName,
  })

  return response.data
}