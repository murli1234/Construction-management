export const buildLabourAmountsSummary = ({
    labours = [],
    bills = [],
    billItems = [],
    expenses = []
  }) => {
    const billToLabourMap = new Map()
  
    bills.forEach((bill) => {
      billToLabourMap.set(
        Number(bill.billId),
        Number(bill.labourId)
      )
    })
  
    // Calculate Total Bill
    const totalByLabour = new Map()
  
    billItems.forEach((item) => {
      const labourId = billToLabourMap.get(Number(item.billId))
  
      if (!labourId) return
  
      const amount = Number(item.amount) || 0
  
      totalByLabour.set(
        labourId,
        (totalByLabour.get(labourId) || 0) + amount
      )
    })
  
    // Calculate Total Paid from Expenses only
    const paidByLabour = new Map()
  
    expenses.forEach((expense) => {
      const labourId = Number(expense.labourId)
  
      if (!labourId) return
  
      const amount = Number(expense.amount) || 0
  
      paidByLabour.set(
        labourId,
        (paidByLabour.get(labourId) || 0) + amount
      )
    })
  
    return labours.map((labour) => {
      const labourId = Number(labour.labourId)
  
      const totalBillAmount =
        totalByLabour.get(labourId) || 0
  
      const totalPaidAmount =
        paidByLabour.get(labourId) || 0
  
      const remainingAmount =
        totalBillAmount - totalPaidAmount
  
      let paymentStatus = 'Settled'
  
      if (remainingAmount > 0.001) {
        paymentStatus = 'Due'
      } else if (remainingAmount < -0.001) {
        paymentStatus = 'Advance'
      }
  
      return {
        ...labour,
        totalBillAmount,
        totalPaidAmount,
        remainingAmount,
        paymentStatus
      }
    })
  }