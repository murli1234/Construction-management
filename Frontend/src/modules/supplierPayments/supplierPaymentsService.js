
import api from '../../services/api'

// ================= SUPPLIER PAYMENT APIs =================

// Get all supplier payments
export const getSupplierPayments = async (search = '') => {
  const response = await api.get('/SupplierPayments', {
    params: { search }
  })
  return response.data
}

// Get supplier payment by ID
export const getSupplierPaymentById = async (paymentId) => {
  const response = await api.post('/SupplierPayments/get', {
    paymentId: Number(paymentId)
  })
  return response.data
}

// Create supplier payment
export const createSupplierPayment = async (data) => {
  const response = await api.post('/SupplierPayments/create', data)
  return response.data
}

// Update supplier payment
export const updateSupplierPayment = async (data) => {
  const response = await api.post('/SupplierPayments/update', data)
  return response.data
}

// Delete supplier payment
export const deleteSupplierPayment = async (paymentId) => {
    const response = await api.post(
      '/SupplierPayments/delete',
      Number(paymentId),
      {
        headers: {
          'Content-Type': 'application/json'
        }
      }
    )
  
    return response.data
  }
// ================= SUPPLIER APIs =================

// Get suppliers
export const getSuppliers = async (search = '') => {
  const response = await api.get('/Suppliers', {
    params: { search }
  })
  return response.data
}

// Create supplier
export const createSupplier = async (data) => {
  const response = await api.post('/Suppliers/create', data)
  return response.data
}

// Get firms
export const getFirms = async () => {
  const response = await api.get('/Firms')
  return response.data
}
