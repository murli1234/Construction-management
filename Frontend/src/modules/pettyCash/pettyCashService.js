
import api from '../../services/api'

const pettyCashService = {
  // Get all petty cash records
  getAll: (search = '') =>
    api.get('/PettyCash', {
      params: { search },
    }),

  // Get petty cash record by ID
  getById: (pettyCashId) =>
    api.post('/PettyCash/get', { pettyCashId }),

  // Create petty cash record
  create: (data) =>
    api.post('/PettyCash/create', data),

  // Update petty cash record
  update: (data) =>
    api.post('/PettyCash/update', data),

  // Delete petty cash record
  delete: (pettyCashId) =>
    api.post(
      '/PettyCash/delete',
      { pettyCashId },
      {
        headers: {
          'Content-Type': 'application/json',
        },
      }
    ),

  // Get employees for searchable dropdown
  getEmployees: () =>
    api.get('/Employees'),
}

export default pettyCashService
