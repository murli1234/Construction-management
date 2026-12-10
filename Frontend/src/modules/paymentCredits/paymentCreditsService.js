import api from '../../services/api'

const paymentCreditsService = {
  getAll: (search = '') =>
    api.get('/PaymentCredits', { params: { search } }),

  getById: (creditId) =>
    api.post('/PaymentCredits/get', { creditId }),

  create: (data) =>
    api.post('/PaymentCredits/create', data),

  update: (data) =>
    api.post('/PaymentCredits/update', data),

  delete: (creditId) =>
    api.post(
      '/PaymentCredits/delete',
      { creditId },
      { headers: { 'Content-Type': 'application/json' } }
    ),

  getSuppliers: () =>
    api.get('/Suppliers'),

  getEmployees: () =>
    api.get('/Employees'),
}

export default paymentCreditsService