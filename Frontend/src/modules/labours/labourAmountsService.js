import api from '../../services/api'

export const getLabourAmountsData = async () => {
  const [
    laboursResponse,
    billsResponse,
    billItemsResponse,
    expensesResponse
  ] = await Promise.all([
    api.get('/Labours'),
    api.get('/LabourBills'),
    api.get('/LabourBillItems'),
    api.get('/Expenses')
  ])

  return {
    labours: laboursResponse.data ?? [],
    bills: billsResponse.data ?? [],
    billItems: billItemsResponse.data ?? [],
    expenses: expensesResponse.data ?? []
  }
}