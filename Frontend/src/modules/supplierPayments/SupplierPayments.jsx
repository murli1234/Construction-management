
import { useEffect, useMemo, useState } from 'react'
import {
  Plus, RefreshCw, Search, ReceiptText, IndianRupee,
  Users, Pencil, Trash2, X, CalendarDays, Truck
} from 'lucide-react'

import styles from './SupplierPayments.module.css'
import {
  getSupplierPayments,
  getSupplierPaymentById,
  createSupplierPayment,
  updateSupplierPayment,
  deleteSupplierPayment,
  getSuppliers,
  createSupplier,
  getFirms
} from './supplierPaymentsService'

const formatAmount = (amount) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`

const formatDate = (date) => {
  if (!date) return '-'
  return new Date(date).toLocaleDateString('en-IN')
}

const today = () => {
  const date = new Date()
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60000)
    .toISOString().slice(0, 10)
}

const getError = (err, fallback) =>
  err.response?.data?.message ||
  err.response?.data?.title ||
  fallback

export default function SupplierPayments() {
  const [payments, setPayments] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [firms, setFirms] = useState([])

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selectedPayment, setSelectedPayment] = useState(null)

  const [paymentDate, setPaymentDate] = useState(today())
  const [supplierId, setSupplierId] = useState('')
  const [firmId, setFirmId] = useState('')
  const [amount, setAmount] = useState('')

  const [supplierPopupOpen, setSupplierPopupOpen] = useState(false)
  const [supplierSaving, setSupplierSaving] = useState(false)
  const [supplierError, setSupplierError] = useState('')
  const [newSupplier, setNewSupplier] = useState({
    supplierName: '',
    supplierAddress: '',
    supplierContactNo: '',
    gstNo: ''
  })

  // Login permissions
  let user = {}
  try {
    user = JSON.parse(sessionStorage.getItem('authUser') || '{}')
  } catch {
    user = {}
  }

  const permissions = Array.isArray(user.permissions)
    ? user.permissions.map(permission =>
        String(permission).trim().toLowerCase()
      )
    : []

  const canCreateSupplier = permissions.includes('supplier.create')
  const canCreatePayment = permissions.includes('supplier_payment.create')
  const canUpdatePayment = permissions.includes('supplier_payment.update')
  const canDeletePayment = permissions.includes('supplier_payment.delete')

  const loadPayments = async (searchValue = search) => {
    try {
      setLoading(true)
      setError('')
      const data = await getSupplierPayments(searchValue)
      setPayments(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(getError(err, 'Unable to load supplier payments.'))
    } finally {
      setLoading(false)
    }
  }

  const loadDropdowns = async () => {
    try {
      const [supplierData, firmData] = await Promise.all([
        getSuppliers(),
        getFirms()
      ])

      setSuppliers(Array.isArray(supplierData) ? supplierData : [])
      setFirms(Array.isArray(firmData) ? firmData : [])
    } catch (err) {
      setFormError(getError(err, 'Unable to load suppliers and firms.'))
    }
  }

  useEffect(() => {
    loadPayments()
    loadDropdowns()
  }, [])

  const summary = useMemo(() => {
    const totalAmount = payments.reduce(
      (sum, payment) => sum + Number(payment.amount || 0), 0
    )

    const supplierSet = new Set(
      payments.map(payment => payment.supplierId)
    )

    return {
      totalPayments: payments.length,
      totalAmount,
      totalSuppliers: supplierSet.size
    }
  }, [payments])

  const resetForm = () => {
    setPaymentDate(today())
    setSupplierId('')
    setFirmId('')
    setAmount('')
    setFormError('')
  }

  const handleAdd = () => {
    if (!canCreatePayment) return

    setSelectedPayment(null)
    resetForm()
    setDrawerOpen(true)
  }

  const handleEdit = async (payment) => {
    if (!canUpdatePayment) return

    setFormError('')
    setSelectedPayment(payment)
    setPaymentDate(payment.paymentDate?.slice(0, 10) || today())
    setSupplierId(String(payment.supplierId || ''))
    setFirmId(String(payment.firmId || ''))
    setAmount(String(payment.amount ?? ''))
    setDrawerOpen(true)

    try {
      const detail = await getSupplierPaymentById(payment.paymentId)

      if (detail) {
        setPaymentDate(detail.paymentDate?.slice(0, 10) || today())
        setSupplierId(String(detail.supplierId || ''))
        setFirmId(String(detail.firmId || ''))
        setAmount(String(detail.amount ?? ''))
      }
    } catch {
      // Keep values already available in the payment list.
    }
  }

  const handleSavePayment = async (event) => {
    event.preventDefault()
    setFormError('')

    // Create permission check
    if (!selectedPayment && !canCreatePayment) {
      setFormError('You do not have permission to create supplier payments.')
      return
    }

    // Update permission check
    if (selectedPayment && !canUpdatePayment) {
      setFormError('You do not have permission to update supplier payments.')
      return
    }

    if (!paymentDate || !supplierId || !firmId || !amount) {
      setFormError('Please fill all required fields.')
      return
    }

    if (Number(amount) <= 0) {
      setFormError('Amount must be greater than zero.')
      return
    }

    const payload = {
      paymentId: selectedPayment?.paymentId || 0,
      supplierId: Number(supplierId),
      paymentDate,
      amount: Number(amount),
      firmId: Number(firmId)
    }

    try {
      setSaving(true)

      if (selectedPayment) {
        await updateSupplierPayment(payload)
      } else {
        await createSupplierPayment(payload)
      }

      setDrawerOpen(false)
      setSelectedPayment(null)
      resetForm()
      await loadPayments()
    } catch (err) {
      setFormError(getError(err, 'Unable to save supplier payment.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (paymentId) => {
    if (!canDeletePayment) return

    if (!window.confirm('Are you sure you want to delete this payment?')) {
      return
    }

    try {
      await deleteSupplierPayment(paymentId)
      await loadPayments()
    } catch (err) {
      alert(getError(err, 'Unable to delete supplier payment.'))
    }
  }

  const handleSearch = (event) => {
    event.preventDefault()
    loadPayments(search)
  }

  const openSupplierPopup = () => {
    if (!canCreateSupplier) return

    setSupplierError('')
    setNewSupplier({
      supplierName: '',
      supplierAddress: '',
      supplierContactNo: '',
      gstNo: ''
    })
    setSupplierPopupOpen(true)
  }

  const handleCreateSupplier = async (event) => {
    event.preventDefault()
    setSupplierError('')

    if (!canCreateSupplier) {
      setSupplierError('You do not have permission to create suppliers.')
      return
    }

    if (!newSupplier.supplierName.trim()) {
      setSupplierError('Supplier name is required.')
      return
    }

    try {
      setSupplierSaving(true)

      await createSupplier({
        supplierName: newSupplier.supplierName.trim(),
        supplierAddress: newSupplier.supplierAddress.trim(),
        supplierContactNo: newSupplier.supplierContactNo.trim(),
        gstNo: newSupplier.gstNo.trim()
      })

      const updatedSuppliers = await getSuppliers()
      const list = Array.isArray(updatedSuppliers) ? updatedSuppliers : []
      setSuppliers(list)

      const created = list.find(supplier =>
        String(supplier.supplierName || '').trim().toLowerCase() ===
        newSupplier.supplierName.trim().toLowerCase()
      )

      if (created) {
        setSupplierId(String(created.supplierId))
      }

      setSupplierPopupOpen(false)
      setNewSupplier({
        supplierName: '',
        supplierAddress: '',
        supplierContactNo: '',
        gstNo: ''
      })
    } catch (err) {
      setSupplierError(getError(err, 'Unable to create supplier.'))
    } finally {
      setSupplierSaving(false)
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.breadcrumb}>
            Construction Management / Suppliers
          </div>
          <h1>Supplier Payments</h1>
          <p>Manage supplier payments and payment records.</p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.refreshButton}
            onClick={() => {
              loadPayments()
              loadDropdowns()
            }}
            disabled={loading}
          >
            <RefreshCw size={17} /> Refresh
          </button>

          {canCreatePayment && (
            <button className={styles.addButton} onClick={handleAdd}>
              <Plus size={19} /> Add Payment
            </button>
          )}
        </div>
      </div>

      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.blueIcon}`}>
            <ReceiptText size={23} />
          </div>
          <div>
            <span>Total Payments</span>
            <strong>{summary.totalPayments}</strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.greenIcon}`}>
            <IndianRupee size={23} />
          </div>
          <div>
            <span>Total Paid Amount</span>
            <strong>{formatAmount(summary.totalAmount)}</strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.purpleIcon}`}>
            <Users size={23} />
          </div>
          <div>
            <span>Total Suppliers</span>
            <strong>{summary.totalSuppliers}</strong>
          </div>
        </div>
      </div>

      <section className={styles.recordsCard}>
        <div className={styles.recordsHeader}>
          <div>
            <h2>Payment Records</h2>
            <p>All registered supplier payments</p>
          </div>
        </div>

        <form className={styles.searchRow} onSubmit={handleSearch}>
          <div className={styles.searchBox}>
            <Search size={19} />
            <input
              placeholder="Search supplier or firm..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>
          <button className={styles.searchButton} type="submit">
            Search
          </button>
          <span className={styles.recordCount}>
            {payments.length} records
          </span>
        </form>

        {error && <div className={styles.errorMessage}>{error}</div>}

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>PAYMENT ID</th>
                <th>SUPPLIER</th>
                <th>PAYMENT DATE</th>
                <th>FIRM</th>
                <th>AMOUNT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" className={styles.emptyState}>
                    Loading payment records...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan="6" className={styles.emptyState}>
                    No supplier payments found.
                  </td>
                </tr>
              ) : payments.map(payment => (
                <tr key={payment.paymentId}>
                  <td>
                    <span className={styles.paymentId}>
                      #{payment.paymentId}
                    </span>
                  </td>
                  <td>
                    <div className={styles.primaryText}>
                      {payment.supplierName || '-'}
                    </div>
                  </td>
                  <td>{formatDate(payment.paymentDate)}</td>
                  <td>{payment.firmName || '-'}</td>
                  <td className={styles.amount}>
                    {formatAmount(payment.amount)}
                  </td>
                  <td>
                    <div className={styles.rowActions}>
                      {canUpdatePayment && (
                        <button
                          className={styles.editButton}
                          title="Edit Payment"
                          onClick={() => handleEdit(payment)}
                        >
                          <Pencil size={17} />
                        </button>
                      )}

                      {canDeletePayment && (
                        <button
                          className={styles.deleteButton}
                          title="Delete Payment"
                          onClick={() => handleDelete(payment.paymentId)}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {drawerOpen && (
        <div className={styles.overlay} onClick={() => setDrawerOpen(false)}>
          <div
            className={styles.drawer}
            onClick={event => event.stopPropagation()}
          >
            <div className={styles.drawerHeader}>
              <div>
                <span className={styles.drawerEyebrow}>
                  SUPPLIER MANAGEMENT
                </span>
                <h2>
                  {selectedPayment ? 'Edit Supplier Payment' : 'Create Supplier Payment'}
                </h2>
                <p>Enter supplier payment information.</p>
              </div>
              <button
                className={styles.closeButton}
                onClick={() => setDrawerOpen(false)}
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className={styles.paymentForm}>
              <div className={styles.drawerBody}>
                <div className={styles.formCard}>
                  <h3>
                    <ReceiptText size={20} />
                    Payment Information
                  </h3>

                  <div className={styles.formFields}>
                    <label className={styles.fieldGroup}>
                      <span>Payment Date <b>*</b></span>
                      <div className={styles.inputWithIcon}>
                        <CalendarDays size={17} />
                        <input
                          type="date"
                          value={paymentDate}
                          onChange={event => setPaymentDate(event.target.value)}
                          required
                        />
                      </div>
                    </label>

                    <label className={styles.fieldGroup}>
                      <span>Supplier <b>*</b></span>
                      <select
                        value={supplierId}
                        onChange={event => setSupplierId(event.target.value)}
                        required
                      >
                        <option value="">Select Supplier</option>
                        {suppliers.map(supplier => (
                          <option
                            key={supplier.supplierId}
                            value={supplier.supplierId}
                          >
                            {supplier.supplierName}
                          </option>
                        ))}
                      </select>
                    </label>

                    {canCreateSupplier && (
                      <button
                        type="button"
                        className={styles.addSupplierButton}
                        onClick={openSupplierPopup}
                      >
                        <Plus size={15} /> Add Supplier
                      </button>
                    )}

                    <label className={styles.fieldGroup}>
                      <span>Firm <b>*</b></span>
                      <select
                        value={firmId}
                        onChange={event => setFirmId(event.target.value)}
                        required
                      >
                        <option value="">Select Firm</option>
                        {firms.map(firm => (
                          <option key={firm.firmId} value={firm.firmId}>
                            {firm.firmName}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className={styles.fieldGroup}>
                      <span>Amount <b>*</b></span>
                      <div className={styles.inputWithIcon}>
                        <IndianRupee size={17} />
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          placeholder="Enter payment amount"
                          value={amount}
                          onChange={event => setAmount(event.target.value)}
                          required
                        />
                      </div>
                    </label>
                  </div>

                  {formError && (
                    <div className={styles.formError}>{formError}</div>
                  )}
                </div>
              </div>

              <div className={styles.drawerFooter}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setDrawerOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.addButton}
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {supplierPopupOpen && (
        <div
          className={styles.overlay}
          onClick={() => setSupplierPopupOpen(false)}
        >
          <div
            className={styles.supplierPopup}
            onClick={event => event.stopPropagation()}
          >
            <div className={styles.drawerHeader}>
              <div>
                <span className={styles.drawerEyebrow}>SUPPLIER MANAGEMENT</span>
                <h2>Add Supplier</h2>
                <p>Enter the new supplier details.</p>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setSupplierPopupOpen(false)}
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleCreateSupplier}>
              <div className={styles.supplierPopupBody}>
                <label className={styles.fieldGroup}>
                  <span>Supplier Name <b>*</b></span>
                  <input
                    value={newSupplier.supplierName}
                    onChange={event => setNewSupplier({
                      ...newSupplier,
                      supplierName: event.target.value
                    })}
                    placeholder="Enter supplier name"
                    required
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span>Address</span>
                  <textarea
                    value={newSupplier.supplierAddress}
                    onChange={event => setNewSupplier({
                      ...newSupplier,
                      supplierAddress: event.target.value
                    })}
                    placeholder="Enter supplier address"
                    rows="2"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span>Contact Number</span>
                  <input
                    value={newSupplier.supplierContactNo}
                    onChange={event => setNewSupplier({
                      ...newSupplier,
                      supplierContactNo: event.target.value
                    })}
                    placeholder="Enter contact number"
                  />
                </label>

                <label className={styles.fieldGroup}>
                  <span>GST Number</span>
                  <input
                    value={newSupplier.gstNo}
                    onChange={event => setNewSupplier({
                      ...newSupplier,
                      gstNo: event.target.value
                    })}
                    placeholder="Enter GST number"
                  />
                </label>

                {supplierError && (
                  <div className={styles.formError}>{supplierError}</div>
                )}
              </div>

              <div className={styles.drawerFooter}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setSupplierPopupOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.addButton}
                  disabled={supplierSaving}
                >
                  {supplierSaving ? 'Saving...' : 'Save Supplier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
