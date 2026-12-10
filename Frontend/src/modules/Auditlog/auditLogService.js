import api from '../../services/api'

// Removes empty filter values so they are not sent to the API
const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(
      ([, value]) => value !== '' && value !== null && value !== undefined
    )
  )

const auditLogService = {
  getAll: (params) =>
    api.get('/AuditLogs', { params: cleanParams(params) }),

  getById: (id) => api.get(`/AuditLogs/${id}`),

  restore: (logId) => api.post('/AuditLogs/restore', { logId }),
}

export default auditLogService