import { useEffect, useState } from 'react'
import {
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  X,
  IndianRupee,
  ChevronDown
} from 'lucide-react'

import {
  getExpenses,
  getExpenseFormData,
  createExpense,
  updateExpense,
  deleteExpense,
  createExpenseCategory,
  deleteExpenseCategory
} from './expensesService'

import styles from './Expenses.module.css'

const formatAmount = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2
  }).format(Number(amount) || 0)

const today = new Date().toISOString().split('T')[0]

const emptyForm = {
  expenseId: 0,
  expenseDate: today,
  siteId: '',
  categoryId: '',
  labourId: '',
  amount: '',
  remark: '',
  paidByEmployeeId: ''
}

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  'Something went wrong.'

// Reusable searchable dropdown
function SearchableSelect({
  options,
  value,
  valueField,
  labelField,
  placeholder,
  searchPlaceholder,
  onChange,
  allowEmpty = false
}) {
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)

  const selectedItem = options.find(
    (item) => String(item[valueField]) === String(value)
  )

  const selectedName = selectedItem?.[labelField] || ''

  useEffect(() => {
    setQuery(selectedName)
  }, [selectedName])

  const filteredOptions = options.filter((item) =>
    String(item[labelField] || '')
      .toLowerCase()
      .includes(query.toLowerCase())
  )

  const handleInputChange = (event) => {
    const text = event.target.value

    setQuery(text)
    setIsOpen(true)

    // Clear previous selection when user types a new value
    onChange('')
  }

  const handleSelect = (item) => {
    setQuery(item ? item[labelField] : '')
    onChange(item ? item[valueField] : '')
    setIsOpen(false)
  }

  const handleBlur = () => {
    setIsOpen(false)

    if (value) {
      setQuery(selectedName)
    } else {
      setQuery('')
    }
  }

  return (
    <div className={styles.searchableSelect}>
      <div className={styles.searchableInputWrapper}>
        <input
          type="text"
          value={query}
          placeholder={searchPlaceholder || placeholder}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          onBlur={handleBlur}
          autoComplete="off"
        />

        <ChevronDown
          size={16}
          className={styles.searchableChevron}
        />
      </div>

      {isOpen && (
        <div className={styles.searchableOptions}>
          {allowEmpty && (
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => handleSelect(null)}
            >
              {placeholder}
            </button>
          )}

          {filteredOptions.length > 0 ? (
            filteredOptions.map((item) => (
              <button
                type="button"
                key={item[valueField]}
                className={
                  String(item[valueField]) === String(value)
                    ? styles.selectedOption
                    : ''
                }
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSelect(item)}
              >
                {item[labelField]}
              </button>
            ))
          ) : (
            <div className={styles.noSearchResults}>
              No matching records found.
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function Expenses() {
  const [expenses, setExpenses] = useState([])
  const [sites, setSites] = useState([])
  const [categories, setCategories] = useState([])
  const [labours, setLabours] = useState([])
  const [employees, setEmployees] = useState([])

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [categoryName, setCategoryName] = useState('')

  const loadData = async () => {
    try {
      setLoading(true)
      setError('')

      const [expenseData, dropdownData] = await Promise.all([
        getExpenses(search),
        getExpenseFormData()
      ])

      setExpenses(Array.isArray(expenseData) ? expenseData : [])
      setSites(dropdownData.sites)
      setCategories(dropdownData.categories)
      setLabours(dropdownData.labours)
      setEmployees(dropdownData.employees)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredExpenses = expenses.filter((expense) => {
    const text = search.trim().toLowerCase()

    if (!text) return true

    const site = sites.find(
      (item) => Number(item.siteId) === Number(expense.siteId)
    )

    const category = categories.find(
      (item) => Number(item.categoryId) === Number(expense.categoryId)
    )

    return [
      site?.siteName,
      category?.categoryName,
      expense.remark,
      expense.expenseDate
    ].some((value) => String(value || '').toLowerCase().includes(text))
  })

  const totalExpense = filteredExpenses.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  )

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value
    }))
  }

  const openCreateForm = () => {
    setForm(emptyForm)
    setShowForm(true)
    setError('')
    setSuccess('')
  }

  const openEditForm = (expense) => {
    setForm({
      expenseId: expense.expenseId,
      expenseDate: expense.expenseDate?.split('T')[0] || today,
      siteId: expense.siteId ?? '',
      categoryId: expense.categoryId ?? '',
      labourId: expense.labourId ?? '',
      amount: expense.amount ?? '',
      remark: expense.remark ?? '',
      paidByEmployeeId: expense.paidByEmployeeId ?? ''
    })

    setShowForm(true)
    setError('')
    setSuccess('')
  }

  const handleSave = async (event) => {
    event.preventDefault()

    if (!form.expenseDate || !form.siteId || !form.categoryId || !form.amount) {
      setError('Please fill all required fields.')
      return
    }

    if (Number(form.amount) <= 0) {
      setError('Amount must be greater than zero.')
      return
    }

    const payload = {
      expenseId: Number(form.expenseId) || 0,
      expenseDate: form.expenseDate,
      siteId: Number(form.siteId),
      categoryId: Number(form.categoryId),
      labourId: form.labourId ? Number(form.labourId) : null,
      amount: Number(form.amount),
      remark: form.remark.trim(),
      paidByEmployeeId: form.paidByEmployeeId
        ? Number(form.paidByEmployeeId)
        : null
    }

    try {
      setSaving(true)
      setError('')

      if (form.expenseId) {
        await updateExpense(payload)
        setSuccess('Expense updated successfully.')
      } else {
        await createExpense(payload)
        setSuccess('Expense created successfully.')
      }

      setShowForm(false)
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (expenseId) => {
    if (!window.confirm('Are you sure you want to delete this expense?')) {
      return
    }

    try {
      setError('')
      await deleteExpense(expenseId)
      setSuccess('Expense deleted successfully.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const handleAddCategory = async () => {
    const name = categoryName.trim()

    if (!name) {
      setError('Please enter a category name.')
      return
    }

    try {
      setError('')
      await createExpenseCategory(name)
      setCategoryName('')

      const data = await getExpenseFormData()
      setCategories(data.categories)

      const addedCategory = data.categories.find(
        (item) =>
          item.categoryName?.toLowerCase() === name.toLowerCase()
      )

      if (addedCategory) {
        updateField('categoryId', addedCategory.categoryId)
      }

      setSuccess('Category added successfully.')
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const handleDeleteCategory = async () => {
    const categoryId = Number(form.categoryId)

    if (!categoryId) {
      setError('Please select a category to delete.')
      return
    }

    const category = categories.find(
      (item) => Number(item.categoryId) === categoryId
    )

    if (!window.confirm(
      `Are you sure you want to delete "${category?.categoryName}"?`
    )) {
      return
    }

    try {
      setError('')
      await deleteExpenseCategory(categoryId)

      const data = await getExpenseFormData()
      setCategories(data.categories)
      updateField('categoryId', '')

      setSuccess('Category deleted successfully.')
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const getName = (items, id, idField, nameField) => {
    const found = items.find(
      (item) => Number(item[idField]) === Number(id)
    )

    return found?.[nameField] || '—'
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Expenses</h1>
          <p>Manage and track all your construction expenses.</p>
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

          <button
            type="button"
            className={styles.addButton}
            onClick={openCreateForm}
          >
            <Plus size={17} />
            Add Expense
          </button>
        </div>
      </div>

      <div className={styles.summaryCard}>
        <div className={styles.summaryIcon}>
          <IndianRupee size={22} />
        </div>

        <div>
          <span>Total Expenses</span>
          <h2>{formatAmount(totalExpense)}</h2>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={17} />
          <input
            type="text"
            placeholder="Search expenses..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <span className={styles.recordCount}>
          {filteredExpenses.length} Expenses
        </span>
      </div>

      {error && (
        <div className={styles.error}>
          {error}
          <button type="button" onClick={() => setError('')}>
            <X size={15} />
          </button>
        </div>
      )}

      {success && (
        <div className={styles.success}>
          {success}
          <button type="button" onClick={() => setSuccess('')}>
            <X size={15} />
          </button>
        </div>
      )}

      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Date</th>
              <th>Site</th>
              <th>Category</th>
              <th>Labour</th>
              <th className={styles.amountColumn}>Amount</th>
              <th>Paid By</th>
              <th>Remark</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="8" className={styles.emptyState}>
                  Loading expenses...
                </td>
              </tr>
            ) : filteredExpenses.length === 0 ? (
              <tr>
                <td colSpan="8" className={styles.emptyState}>
                  No expense records found.
                </td>
              </tr>
            ) : (
              filteredExpenses.map((expense) => (
                <tr key={expense.expenseId}>
                  <td>{expense.expenseDate?.split('T')[0] || '—'}</td>

                  <td>
                    {getName(sites, expense.siteId, 'siteId', 'siteName')}
                  </td>

                  <td>
                    {getName(
                      categories,
                      expense.categoryId,
                      'categoryId',
                      'categoryName'
                    )}
                  </td>

                  <td>
                    {getName(
                      labours,
                      expense.labourId,
                      'labourId',
                      'labourName'
                    )}
                  </td>

                  <td className={styles.amountColumn}>
                    {formatAmount(expense.amount)}
                  </td>

                  <td>
                    {getName(
                      employees,
                      expense.paidByEmployeeId,
                      'employeeId',
                      'fullName'
                    )}
                  </td>

                  <td>{expense.remark || '—'}</td>

                  <td>
                    <div className={styles.rowActions}>
                      <button
                        type="button"
                        title="Edit"
                        onClick={() => openEditForm(expense)}
                      >
                        <Pencil size={16} />
                      </button>

                      <button
                        type="button"
                        title="Delete"
                        onClick={() => handleDelete(expense.expenseId)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <div>
                <h2>
                  {form.expenseId ? 'Edit Expense' : 'Add Expense'}
                </h2>
                <p>Enter expense details below.</p>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setShowForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <div className={styles.formGrid}>
                <label>
                  Expense Date *
                  <input
                    type="date"
                    value={form.expenseDate}
                    onChange={(e) => updateField('expenseDate', e.target.value)}
                    required
                  />
                </label>

                <label>
                  Site *
                  <select
                    value={form.siteId}
                    onChange={(e) => updateField('siteId', e.target.value)}
                    required
                  >
                    <option value="">Select Site</option>
                    {sites.map((site) => (
                      <option key={site.siteId} value={site.siteId}>
                        {site.siteName}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  Expense Category *
                  <div className={styles.categorySelect}>
                    <select
                      value={form.categoryId}
                      onChange={(e) => updateField('categoryId', e.target.value)}
                      required
                    >
                      <option value="">Select Category</option>
                      {categories.map((category) => (
                        <option
                          key={category.categoryId}
                          value={category.categoryId}
                        >
                          {category.categoryName}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      title="Delete selected category"
                      onClick={handleDeleteCategory}
                      disabled={!form.categoryId}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div className={styles.addCategory}>
                    <input
                      type="text"
                      placeholder="New category name"
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                    />

                    <button type="button" onClick={handleAddCategory}>
                      <Plus size={15} />
                      Add
                    </button>
                  </div>
                </label>

                <label>
                  Labour
                  <SearchableSelect
                    options={labours}
                    value={form.labourId}
                    valueField="labourId"
                    labelField="labourName"
                    placeholder="No Labour"
                    searchPlaceholder="Search labour..."
                    onChange={(value) => updateField('labourId', value)}
                    allowEmpty
                  />
                </label>

                <label>
                  Amount *
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="Enter amount"
                    value={form.amount}
                    onChange={(e) => updateField('amount', e.target.value)}
                    required
                  />
                </label>

                <label>
                  Paid By
                  <SearchableSelect
                    options={employees}
                    value={form.paidByEmployeeId}
                    valueField="employeeId"
                    labelField="fullName"
                    placeholder="Select Employee"
                    searchPlaceholder="Search employee..."
                    onChange={(value) =>
                      updateField('paidByEmployeeId', value)
                    }
                  />
                </label>

                <label className={styles.fullWidth}>
                  Remark
                  <textarea
                    rows="3"
                    placeholder="Enter expense details..."
                    value={form.remark}
                    onChange={(e) => updateField('remark', e.target.value)}
                  />
                </label>
              </div>

              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className={styles.saveButton}
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Expense'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}