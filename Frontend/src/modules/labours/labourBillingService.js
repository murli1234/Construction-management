
import api from '../../services/api'

// ===============================
// LABOUR BILL APIs
// ===============================

export const getLabourBills = async (search = '') => {
  const response = await api.get('/LabourBills', {
    params: { search }
  })
  return response.data
}

export const getLabourBillById = async (billId) => {
  const response = await api.post('/LabourBills/get', {
    billId: Number(billId)
  })
  return response.data
}

export const createLabourBill = async (data) => {
  const response = await api.post('/LabourBills/create', data)
  return response.data
}

export const updateLabourBill = async (data) => {
  const response = await api.post('/LabourBills/update', data)
  return response.data
}

export const deleteLabourBill = async (billId) => {
  const response = await api.post('/LabourBills/delete', {
    billId: Number(billId)
  })
  return response.data
}

// ===============================
// LABOUR BILL ITEM APIs
// ===============================

export const getLabourBillItems = async (search = '') => {
  const response = await api.get('/LabourBillItems', {
    params: { search }
  })
  return response.data
}

export const createLabourBillItem = async (data) => {
  const response = await api.post('/LabourBillItems/create', data)
  return response.data
}

export const updateLabourBillItem = async (data) => {
  const response = await api.post('/LabourBillItems/update', data)
  return response.data
}

export const deleteLabourBillItem = async (itemId) => {
  const response = await api.post('/LabourBillItems/delete', {
    itemId: Number(itemId)
  })
  return response.data
}

// ===============================
// LABOUR BILL PHOTO UPLOAD
// ===============================

export const uploadLabourBillPhoto = async (billId, photoFile) => {
  const formData = new FormData()

  formData.append('BillId', Number(billId))
  formData.append('BillPhoto', photoFile)

  const response = await api.post(
    '/LabourBillFiles/upload',
    formData
  )

  return response.data
}

// ===============================
// WORK TYPE APIs
// ===============================

export const getWorkTypeDropdown = async (search = '') => {
  const response = await api.get('/WorkTypes', {
    params: { search }
  })
  return response.data
}

export const createWorkType = async (workTypeName) => {
  const response = await api.post('/WorkTypes/create', {
    workTypeName: workTypeName.trim()
  })
  return response.data
}

// ===============================
// DROPDOWN APIs
// ===============================

export const getLabourDropdown = async () => {
  const response = await api.get('/Labours')
  return response.data
}

export const getSiteDropdown = async () => {
  const response = await api.get('/Sites')
  return response.data
}
