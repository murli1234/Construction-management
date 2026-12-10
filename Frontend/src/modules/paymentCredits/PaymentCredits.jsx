
import { useEffect, useMemo, useState } from 'react'
import {
  Plus, RefreshCw, Search, ReceiptText, IndianRupee,
  Users, Pencil, Trash2, X, CalendarDays
} from 'lucide-react'

import styles from '../supplierPayments/SupplierPayments.module.css'
import paymentCreditsService from './paymentCreditsService'

const unwrap = (response) => response?.data ?? response

const formatAmount = (amount) =>
  `₹${Number(amount || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`

const formatDate = (date) => {
  if (!date) return '-'

  const value = String(date).slice(0, 10)
  const [year, month, day] = value.split('-')

  return year && month && day ? `${day}/${month}/${year}` : value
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

export default function PaymentCredits() {
  const [credits, setCredits] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [employees, setEmployees] = useState([])

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [formError, setFormError] = useState('')

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [selectedCredit, setSelectedCredit] = useState(null)

  const [creditDate, setCreditDate] = useState(today())
  const [supplierId, setSupplierId] = useState('')
  const [employeeId, setEmployeeId] = useState('')
  const [amount, setAmount] = useState('')
  const [remark, setRemark] = useState('')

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

  const canCreate = permissions.includes('payment_credit.create')
  const canUpdate = permissions.includes('payment_credit.update')
  const canDelete = permissions.includes('payment_credit.delete')

  const loadCredits = async (searchValue = search) => {
    try {
      setLoading(true)
      setError('')

      const response = await paymentCreditsService.getAll(searchValue)
      const data = unwrap(response)

      setCredits(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(getError(err, 'Unable to load payment credits.'))
    } finally {
      setLoading(false)
    }
  }

  const loadDropdowns = async () => {
    try {
      const [supplierResponse, employeeResponse] = await Promise.all([
        paymentCreditsService.getSuppliers(),
        paymentCreditsService.getEmployees()
      ])

      const supplierData = unwrap(supplierResponse)
      const employeeData = unwrap(employeeResponse)

      setSuppliers(Array.isArray(supplierData) ? supplierData : [])
      setEmployees(Array.isArray(employeeData) ? employeeData : [])
    } catch (err) {
      setFormError(getError(err, 'Unable to load suppliers and employees.'))
    }
  }

  useEffect(() => {
    loadCredits()
    loadDropdowns()
  }, [])

  const summary = useMemo(() => {
    const totalAmount = credits.reduce(
      (sum, credit) => sum + Number(credit.amount || 0),
      0
    )

    const supplierSet = new Set(
      credits.map(credit => credit.supplierId).filter(Boolean)
    )

    return {
      totalCredits: credits.length,
      totalAmount,
      totalSuppliers: supplierSet.size
    }
  }, [credits])

  const resetForm = () => {
    setCreditDate(today())
    setSupplierId('')
    setEmployeeId('')
    setAmount('')
    setRemark('')
    setFormError('')
  }

  const handleAdd = () => {
    if (!canCreate) return

    setSelectedCredit(null)
    resetForm()
    setDrawerOpen(true)
  }

  const handleEdit = async (credit) => {
    if (!canUpdate) return

    setFormError('')
    setSelectedCredit(credit)
    setCreditDate(credit.creditDate?.slice(0, 10) || today())
    setSupplierId(String(credit.supplierId || ''))
    setEmployeeId(String(credit.employeeId || ''))
    setAmount(String(credit.amount ?? ''))
    setRemark(credit.remark || '')
    setDrawerOpen(true)

    try {
      const response = await paymentCreditsService.getById(credit.creditId)
      const detail = unwrap(response)

      if (detail) {
        setCreditDate(detail.creditDate?.slice(0, 10) || today())
        setSupplierId(String(detail.supplierId || ''))
        setEmployeeId(String(detail.employeeId || ''))
        setAmount(String(detail.amount ?? ''))
        setRemark(detail.remark || '')
      }
    } catch {
      // Keep values already available in the credit list.
    }
  }

  const handleSave = async (event) => {
    event.preventDefault()
    setFormError('')

    if (!selectedCredit && !canCreate) {
      setFormError('You do not have permission to create payment credits.')
      return
    }

    if (selectedCredit && !canUpdate) {
      setFormError('You do not have permission to update payment credits.')
      return
    }

    if (!creditDate || !supplierId || !employeeId || !amount) {
      setFormError('Please fill all required fields.')
      return
    }

    if (Number(amount) <= 0) {
      setFormError('Amount must be greater than zero.')
      return
    }

    const payload = {
      creditId: selectedCredit?.creditId || 0,
      supplierId: Number(supplierId),
      creditDate,
      amount: Number(amount),
      remark: remark.trim(),
      employeeId: Number(employeeId)
    }

    try {
      setSaving(true)

      if (selectedCredit) {
        await paymentCreditsService.update(payload)
      } else {
        await paymentCreditsService.create(payload)
      }

      setDrawerOpen(false)
      setSelectedCredit(null)
      resetForm()
      await loadCredits()
    } catch (err) {
      setFormError(getError(err, 'Unable to save payment credit.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (creditId) => {
    if (!canDelete) return

    if (!window.confirm('Are you sure you want to delete this payment credit?')) {
      return
    }

    try {
      await paymentCreditsService.delete(creditId)
      await loadCredits()
    } catch (err) {
      alert(getError(err, 'Unable to delete payment credit.'))
    }
  }

  const handleSearch = (event) => {
    event.preventDefault()
    loadCredits(search)
  }

  const getSupplierName = (credit) =>
    credit.supplierName ||
    suppliers.find(item => Number(item.supplierId) === Number(credit.supplierId))
      ?.supplierName ||
    (credit.supplierId ? `Supplier #${credit.supplierId}` : '-')

  const getEmployeeName = (credit) =>
    credit.employeeName ||
    employees.find(item => Number(item.employeeId) === Number(credit.employeeId))
      ?.fullName ||
    employees.find(item => Number(item.employeeId) === Number(credit.employeeId))
      ?.employeeName ||
    (credit.employeeId ? `Employee #${credit.employeeId}` : '-')

  return (
    <div className={styles.page}>
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.breadcrumb}>
            Construction Management / Payments
          </div>
          <h1>Payment Credits</h1>
          <p>Manage supplier credit records and transactions.</p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.refreshButton}
            onClick={() => {
              loadCredits()
              loadDropdowns()
            }}
            disabled={loading}
          >
            <RefreshCw size={17} /> Refresh
          </button>

          {canCreate && (
            <button className={styles.addButton} onClick={handleAdd}>
              <Plus size={19} /> Add Credit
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
            <span>Total Credits</span>
            <strong>{summary.totalCredits}</strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.greenIcon}`}>
            <IndianRupee size={23} />
          </div>
          <div>
            <span>Total Credit Amount</span>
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
            <h2>Credit Records</h2>
            <p>All registered payment credit records</p>
          </div>
        </div>

        <form className={styles.searchRow} onSubmit={handleSearch}>
          <div className={styles.searchBox}>
            <Search size={19} />
            <input
              placeholder="Search payment credits..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>

          <button className={styles.searchButton} type="submit">
            Search
          </button>

          <span className={styles.recordCount}>
            {credits.length} records
          </span>
        </form>

        {error && <div className={styles.errorMessage}>{error}</div>}

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>CREDIT ID</th>
                <th>SUPPLIER</th>
                <th>CREDIT DATE</th>
                <th>EMPLOYEE</th>
                <th>AMOUNT</th>
                <th>REMARK</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className={styles.emptyState}>
                    Loading payment credit records...
                  </td>
                </tr>
              ) : credits.length === 0 ? (
                <tr>
                  <td colSpan="7" className={styles.emptyState}>
                    No payment credits found.
                  </td>
                </tr>
              ) : credits.map(credit => (
                <tr key={credit.creditId}>
                  <td>
                    <span className={styles.paymentId}>
                      #{credit.creditId}
                    </span>
                  </td>

                  <td>
                    <div className={styles.primaryText}>
                      {getSupplierName(credit)}
                    </div>
                  </td>

                  <td>{formatDate(credit.creditDate)}</td>
                  <td>{getEmployeeName(credit)}</td>

                  <td className={styles.amount}>
                    {formatAmount(credit.amount)}
                  </td>

                  <td>{credit.remark || '-'}</td>

                  <td>
                    <div className={styles.rowActions}>
                      {canUpdate && (
                        <button
                          className={styles.editButton}
                          title="Edit Credit"
                          onClick={() => handleEdit(credit)}
                        >
                          <Pencil size={17} />
                        </button>
                      )}

                      {canDelete && (
                        <button
                          className={styles.deleteButton}
                          title="Delete Credit"
                          onClick={() => handleDelete(credit.creditId)}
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
                  PAYMENT MANAGEMENT
                </span>
                <h2>
                  {selectedCredit ? 'Edit Payment Credit' : 'Create Payment Credit'}
                </h2>
                <p>Enter payment credit information.</p>
              </div>

              <button
                className={styles.closeButton}
                onClick={() => setDrawerOpen(false)}
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSave} className={styles.paymentForm}>
              <div className={styles.drawerBody}>
                <div className={styles.formCard}>
                  <h3>
                    <ReceiptText size={20} />
                    Credit Information
                  </h3>

                  <div className={styles.formFields}>
                    <label className={styles.fieldGroup}>
                      <span>Credit Date <b>*</b></span>
                      <div className={styles.inputWithIcon}>
                        <CalendarDays size={17} />
                        <input
                          type="date"
                          value={creditDate}
                          onChange={event => setCreditDate(event.target.value)}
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

                    <label className={styles.fieldGroup}>
                      <span>Employee <b>*</b></span>
                      <select
                        value={employeeId}
                        onChange={event => setEmployeeId(event.target.value)}
                        required
                      >
                        <option value="">Select Employee</option>
                        {employees.map(employee => (
                          <option
                            key={employee.employeeId}
                            value={employee.employeeId}
                          >
                            {employee.fullName || employee.employeeName || `Employee #${employee.employeeId}`}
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
                          placeholder="Enter credit amount"
                          value={amount}
                          onChange={event => setAmount(event.target.value)}
                          required
                        />
                      </div>
                    </label>

                    <label className={styles.fieldGroup}>
                      <span>Remark</span>
                      <textarea
                        rows="3"
                        maxLength="500"
                        placeholder="Enter remark (optional)"
                        value={remark}
                        onChange={event => setRemark(event.target.value)}
                      />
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
                  {saving ? 'Saving...' : 'Save Credit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
