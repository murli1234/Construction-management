import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Plus,
  RefreshCw,
  Search,
  Pencil,
  Trash2,
  X,
  Wallet,
  TrendingUp,
  TrendingDown,
  Users,
  ChevronDown,
} from 'lucide-react'

import styles from './PettyCash.module.css'
import pettyCashService from './pettyCashService'
import api from '../../services/api'

function PettyCash() {
  const [records, setRecords] = useState([])
  const [employees, setEmployees] = useState([])
  const [paymentCredits, setPaymentCredits] = useState([])
  const [expenses, setExpenses] = useState([])

  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [saving, setSaving] = useState(false)

  const [employeeSearch, setEmployeeSearch] = useState('')
  const [employeeDropdownOpen, setEmployeeDropdownOpen] = useState(false)

  const [formData, setFormData] = useState({
    employeeId: '',
    credit: '',
    debit: '',
    remaining: '',
  })

  // Permissions
  const permissions = useMemo(() => {
    try {
      const user = JSON.parse(sessionStorage.getItem('authUser') || '{}')
      return user.permissions || []
    } catch {
      return []
    }
  }, [])

  const hasPermission = (permission) =>
    permissions.some(
      (item) =>
        (typeof item === 'string'
          ? item
          : item.permissionKey || item.key) === permission
    )

  const canView = hasPermission('petty_cash.view')
  const canCreate = hasPermission('petty_cash.create')
  const canUpdate = hasPermission('petty_cash.update')
  const canDelete = hasPermission('petty_cash.delete')

  // Handle API response arrays (supports many response shapes)
  const getArray = (response) => {
    const data = response?.data

    if (Array.isArray(data)) return data

    const candidates = [
      data?.data,
      data?.items,
      data?.result,
      data?.results,
      data?.credits,
      data?.paymentCredits,
      data?.$values,
    ]

    for (const item of candidates) {
      if (Array.isArray(item)) return item
    }

    return []
  }

  // Load all data
  const loadData = useCallback(async () => {
    if (!canView) {
      setError('You do not have permission to view petty cash records.')
      return
    }

    try {
      setLoading(true)
      setError('')

      const [recordsRes, employeesRes, creditsRes, expensesRes] =
        await Promise.all([
          pettyCashService.getAll(search),
          pettyCashService.getEmployees(),
          api.get('/PaymentCredits'),
          api.get('/Expenses'),
        ])

      const creditList = getArray(creditsRes)

      console.log('PaymentCredits raw response:', creditsRes.data)
      console.log('PaymentCredits parsed list:', creditList)

      setRecords(getArray(recordsRes))
      setEmployees(getArray(employeesRes))
      setPaymentCredits(creditList)
      setExpenses(getArray(expensesRes))
    } catch (err) {
      console.error('Petty cash load error:', err)

      setError(
        err.response?.data?.message ||
          'Failed to load petty cash records.'
      )
    } finally {
      setLoading(false)
    }
  }, [search, canView])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Employee details
  const getEmployeeName = (employeeId) => {
    const employee = employees.find(
      (item) => Number(item.employeeId) === Number(employeeId)
    )

    return (
      employee?.fullName ||
      employee?.employeeName ||
      employee?.name ||
      `Employee #${employeeId}`
    )
  }

  const getEmployeeCode = (employee) =>
    employee?.empCode ||
    employee?.employeeCode ||
    employee?.employeeId

  // Calculate employee credit from Payment Credits
  const getEmployeeCredit = (employeeId) => {
    const matched = paymentCredits.filter(
      (item) =>
        Number(item.employeeId ?? item.EmployeeId) === Number(employeeId)
    )

    return matched.reduce(
      (total, item) => total + Number(item.amount ?? item.Amount ?? 0),
      0
    )
  }

  // Calculate employee debit from Expenses
  const getEmployeeDebit = (employeeId) =>
    expenses.reduce((total, item) => {
      const paidByEmployeeId =
        item.paidByEmployeeId ?? item.PaidByEmployeeId

      if (Number(paidByEmployeeId) === Number(employeeId)) {
        return total + Number(item.amount || 0)
      }

      return total
    }, 0)

  // Open Add Drawer
  const openAddDrawer = () => {
    if (!canCreate) return

    setEditingId(null)

    setFormData({
      employeeId: '',
      credit: '',
      debit: '',
      remaining: '',
    })

    setEmployeeSearch('')
    setEmployeeDropdownOpen(false)
    setError('')
    setDrawerOpen(true)
  }

  // Open Edit Drawer
  const openEditDrawer = async (record) => {
    if (!canUpdate) return

    try {
      setError('')

      const response = await pettyCashService.getById(
        record.pettyCashId
      )

      const item = response.data

      setEditingId(item.pettyCashId)

      const liveCredit = getEmployeeCredit(item.employeeId)
      const liveDebit = getEmployeeDebit(item.employeeId)

      setFormData({
        employeeId: item.employeeId ?? '',
        credit: liveCredit.toFixed(2),
        debit: liveDebit.toFixed(2),
        remaining: (liveCredit - liveDebit).toFixed(2),
      })

      setEmployeeSearch(
        item.employeeId
          ? getEmployeeName(item.employeeId)
          : ''
      )

      setEmployeeDropdownOpen(false)
      setDrawerOpen(true)
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load record.'
      )
    }
  }

  // Select Employee
  const handleEmployeeSelect = (employee) => {
    const employeeId = employee.employeeId

    const credit = getEmployeeCredit(employeeId)
    const debit = getEmployeeDebit(employeeId)

    setFormData((prev) => ({
      ...prev,
      employeeId,
      credit: credit.toFixed(2),
      debit: debit.toFixed(2),
      remaining: (credit - debit).toFixed(2),
    }))

    setEmployeeSearch(getEmployeeName(employeeId))
    setEmployeeDropdownOpen(false)
  }

  // Handle form field changes
  const handleFieldChange = (field, value) => {
    setFormData((prev) => {
      const updated = {
        ...prev,
        [field]: value,
      }

      if (field === 'credit' || field === 'debit') {
        const credit =
          Number(
            field === 'credit'
              ? value
              : updated.credit
          ) || 0

        const debit =
          Number(
            field === 'debit'
              ? value
              : updated.debit
          ) || 0

        updated.remaining = (credit - debit).toFixed(2)
      }

      return updated
    })
  }

  // Add / Update Record
  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!formData.employeeId) {
      setError('Please select an employee.')
      return
    }

    const payload = {
      pettyCashId: editingId || 0,
      employeeId: Number(formData.employeeId),
      credit: Number(formData.credit) || 0,
      debit: Number(formData.debit) || 0,
      remaining: Number(formData.remaining) || 0,
    }

    console.log('Petty cash payload:', payload)

    try {
      setSaving(true)
      setError('')

      if (editingId) {
        await pettyCashService.update(payload)
      } else {
        await pettyCashService.create(payload)
      }

      setDrawerOpen(false)
      setEditingId(null)

      await loadData()
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to save petty cash record.'
      )
    } finally {
      setSaving(false)
    }
  }

  // Delete Record
  const handleDelete = async (record) => {
    if (!canDelete) return

    const confirmed = window.confirm(
      `Are you sure you want to delete Petty Cash #${record.pettyCashId}?`
    )

    if (!confirmed) return

    try {
      setError('')

      await pettyCashService.delete(record.pettyCashId)

      await loadData()
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to delete petty cash record.'
      )
    }
  }

  // Search Employees
  const filteredEmployees = employees.filter((employee) => {
    const name = getEmployeeName(
      employee.employeeId
    ).toLowerCase()

    const code = String(
      getEmployeeCode(employee) || ''
    ).toLowerCase()

    const query = employeeSearch.toLowerCase()

    return name.includes(query) || code.includes(query)
  })

  // Live values: always calculated from latest Payment Credits & Expenses
  const displayRecords = records.map((record) => {
    const credit = getEmployeeCredit(record.employeeId)
    const debit = getEmployeeDebit(record.employeeId)

    return {
      ...record,
      credit,
      debit,
      remaining: credit - debit,
    }
  })

  // Summary Calculations
  const totalCredit = displayRecords.reduce(
    (sum, item) => sum + Number(item.credit || 0),
    0
  )

  const totalDebit = displayRecords.reduce(
    (sum, item) => sum + Number(item.debit || 0),
    0
  )

  const totalRemaining = displayRecords.reduce(
    (sum, item) => sum + Number(item.remaining || 0),
    0
  )

  const formatAmount = (amount) =>
    Number(amount || 0).toLocaleString('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2,
    })

  if (!canView) {
    return (
      <div className={styles.page}>
        <div className={styles.errorMessage}>
          You do not have permission to view petty cash records.
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>

      {/* PAGE HEADER */}
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.breadcrumb}>
            Finance / Petty Cash
          </div>

          <h1>Petty Cash</h1>

          <p>
            Manage employee-wise petty cash balances.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {canCreate && (
            <button
              type="button"
              className={styles.addButton}
              onClick={openAddDrawer}
            >
              <Plus size={17} />
              Add Petty Cash
            </button>
          )}
        </div>
      </div>

      {/* ERROR MESSAGE */}
      {error && (
        <div className={styles.errorMessage}>
          {error}
        </div>
      )}

      {/* SUMMARY CARDS */}
      <div className={styles.summaryGrid}>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.blueIcon}`}>
            <TrendingUp size={20} />
          </div>

          <div>
            <span>Total Credit</span>
            <h2>{formatAmount(totalCredit)}</h2>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.purpleIcon}`}>
            <TrendingDown size={20} />
          </div>

          <div>
            <span>Total Debit</span>
            <h2>{formatAmount(totalDebit)}</h2>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.greenIcon}`}>
            <Wallet size={20} />
          </div>

          <div>
            <span>Total Remaining</span>
            <h2>{formatAmount(totalRemaining)}</h2>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.blueIcon}`}>
            <Users size={20} />
          </div>

          <div>
            <span>Employees</span>
            <h2>{records.length}</h2>
          </div>
        </div>

      </div>

      {/* RECORDS TABLE */}
      <div className={styles.recordsCard}>

        <div className={styles.recordsHeader}>
          <div>
            <h2>Petty Cash Records</h2>

            <span className={styles.recordCount}>
              {records.length} records
            </span>
          </div>
        </div>

        {/* SEARCH */}
        <div className={styles.searchRow}>
          <div className={styles.searchBox}>
            <Search size={17} />

            <input
              type="text"
              placeholder="Search by employee or record ID..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              onKeyDown={(event) => {
                if (event.key === 'Enter') loadData()
              }}
            />
          </div>

          <button
            type="button"
            className={styles.searchButton}
            onClick={loadData}
          >
            Search
          </button>
        </div>

        {/* TABLE */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Petty Cash ID</th>
                <th>Employee</th>
                <th>Credit</th>
                <th>Debit</th>
                <th>Remaining</th>

                {(canUpdate || canDelete) && (
                  <th>Actions</th>
                )}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    Loading records...
                  </td>
                </tr>
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className={styles.emptyState}>
                      No petty cash records found.
                    </div>
                  </td>
                </tr>
              ) : (
                displayRecords.map((record) => (
                  <tr key={record.pettyCashId}>

                    <td>
                      <span className={styles.paymentId}>
                        #{record.pettyCashId}
                      </span>
                    </td>

                    <td>
                      <div className={styles.primaryText}>
                        {getEmployeeName(record.employeeId)}
                      </div>

                      <small>
                        Employee ID: {record.employeeId}
                      </small>
                    </td>

                    <td className={styles.amount}>
                      {formatAmount(record.credit)}
                    </td>

                    <td className={styles.amount}>
                      {formatAmount(record.debit)}
                    </td>

                    <td className={styles.amount}>
                      {formatAmount(record.remaining)}
                    </td>

                    {(canUpdate || canDelete) && (
                      <td>
                        <div className={styles.rowActions}>

                          {canUpdate && (
                            <button
                              type="button"
                              className={styles.editButton}
                              onClick={() =>
                                openEditDrawer(record)
                              }
                              title="Edit"
                            >
                              <Pencil size={16} />
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              className={styles.deleteButton}
                              onClick={() =>
                                handleDelete(record)
                              }
                              title="Delete"
                            >
                              <Trash2 size={16} />
                            </button>
                          )}

                        </div>
                      </td>
                    )}

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD / UPDATE DRAWER */}
      {drawerOpen && (
        <div
          className={styles.overlay}
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className={styles.drawer}
            onClick={(event) => event.stopPropagation()}
          >

            {/* DRAWER HEADER */}
            <div className={styles.drawerHeader}>
              <div>
                <span className={styles.drawerEyebrow}>
                  PETTY CASH MANAGEMENT
                </span>

                <h2>
                  {editingId
                    ? 'Update Petty Cash'
                    : 'Add Petty Cash'}
                </h2>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setDrawerOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>

              <div className={styles.drawerBody}>
                <div className={styles.formCard}>

                  {/* EMPLOYEE SEARCHABLE DROPDOWN */}
                  <div className={styles.formPlaceholder}>
                    <label>Employee *</label>

                    <div className={styles.pettyEmployeeSelect}>

                      <div className={styles.pettyEmployeeInput}>
                        <input
                          type="text"
                          placeholder="Search employee name or ID..."
                          value={employeeSearch}
                          onFocus={() =>
                            setEmployeeDropdownOpen(true)
                          }
                          onChange={(event) => {
                            setEmployeeSearch(event.target.value)
                            setEmployeeDropdownOpen(true)

                            setFormData((prev) => ({
                              ...prev,
                              employeeId: '',
                            }))
                          }}
                          required={!formData.employeeId}
                        />

                        <ChevronDown size={17} />
                      </div>

                      {employeeDropdownOpen && (
                        <div className={styles.pettyEmployeeOptions}>

                          {filteredEmployees.length === 0 ? (
                            <div className={styles.pettyEmployeeEmpty}>
                              No employees found
                            </div>
                          ) : (
                            filteredEmployees.map((employee) => (
                              <button
                                type="button"
                                key={employee.employeeId}
                                onClick={() =>
                                  handleEmployeeSelect(employee)
                                }
                              >
                                <strong>
                                  {getEmployeeName(employee.employeeId)}
                                </strong>

                                <small>
                                  ID: {getEmployeeCode(employee)}
                                </small>
                              </button>
                            ))
                          )}

                        </div>
                      )}
                    </div>
                  </div>

                  {/* CREDIT */}
                  <div className={styles.formPlaceholder}>
                    <label>Credit *</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.credit}
                      onChange={(event) =>
                        handleFieldChange(
                          'credit',
                          event.target.value
                        )
                      }
                      required
                    />
                  </div>

                  {/* DEBIT */}
                  <div className={styles.formPlaceholder}>
                    <label>Debit *</label>

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.debit}
                      onChange={(event) =>
                        handleFieldChange(
                          'debit',
                          event.target.value
                        )
                      }
                      required
                    />
                  </div>

                  {/* REMAINING */}
                  <div className={styles.formPlaceholder}>
                    <label>Remaining *</label>

                    <input
                      type="number"
                      step="0.01"
                      value={formData.remaining}
                      onChange={(event) =>
                        handleFieldChange(
                          'remaining',
                          event.target.value
                        )
                      }
                      required
                    />
                  </div>

                </div>
              </div>

              {/* DRAWER FOOTER */}
              <div className={styles.drawerFooter}>

                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setDrawerOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={styles.addButton}
                  disabled={saving}
                >
                  {saving
                    ? 'Saving...'
                    : editingId
                      ? 'Update Record'
                      : 'Save Record'}
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}

export default PettyCash