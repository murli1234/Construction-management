import api from '../../services/api'

// Get all sites
export const getAllSites = async (search = '') => {
  const response = await api.get('/Sites', {
    params: { search },
  })

  return response.data
}

// Get site by ID
export const getSiteById = async (siteId) => {
  const response = await api.post('/Sites/get', {
    siteId,
  })

  return response.data
}

// Create site
export const createSite = async (siteName) => {
  const response = await api.post('/Sites/create', {
    siteName,
  })

  return response.data
}

// Update site
export const updateSite = async (siteId, siteName) => {
  const response = await api.post('/Sites/update', {
    siteId,
    siteName,
  })

  return response.data
}

// Delete site
export const deleteSite = async (siteId, siteName) => {
    const response = await api.post('/Sites/delete', {
      siteId: Number(siteId),
      siteName: siteName,
    })
  
    return response.data
  }