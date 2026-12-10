
import api from '../../services/api'

// ==================== EXPENSE APIs ====================

export const getExpenses = async (search = '') => {
  const response = await api.get('/Expenses', {
    params: { search }
  })

  return response.data ?? []
}

export const getExpenseById = async (expenseId) => {
  const response = await api.post('/Expenses/get', {
    expenseId
  })

  return response.data
}

export const createExpense = async (expenseData) => {
  const response = await api.post('/Expenses/create', expenseData)
  return response.data
}

export const updateExpense = async (expenseData) => {
  const response = await api.post('/Expenses/update', expenseData)
  return response.data
}

export const deleteExpense = async (expenseId) => {
  const response = await api.post('/Expenses/delete', {
    expenseId
  })

  return response.data
}

// ==================== DROPDOWN APIs ====================

export const getExpenseFormData = async () => {
  const [
    sitesResponse,
    categoriesResponse,
    laboursResponse,
    employeesResponse
  ] = await Promise.all([
    api.get('/Sites'),
    api.get('/ExpenseCategories'),
    api.get('/Labours'),
    api.get('/Employees')
  ])

  return {
    sites: sitesResponse.data ?? [],
    categories: categoriesResponse.data ?? [],
    labours: laboursResponse.data ?? [],
    employees: employeesResponse.data ?? []
  }
}

// ==================== EXPENSE CATEGORY APIs ====================

export const createExpenseCategory = async (categoryName) => {
  const response = await api.post('/ExpenseCategories/create', {
    categoryName
  })

  return response.data
}

export const deleteExpenseCategory = async (categoryId) => {
  const response = await api.post('/ExpenseCategories/delete', {
    categoryId
  })

  return response.data
}
