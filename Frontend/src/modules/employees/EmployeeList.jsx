import { useEffect, useState } from 'react'
import {
  Search,
  RefreshCw,
  Users,
  AlertCircle,
  Plus,
  Pencil,
  X,
} from 'lucide-react'
import { getAllEmployees, updateEmployee } from './employeeService'
import EmployeeCreateDrawer from './EmployeeCreateDrawer'
import styles from './EmployeeList.module.css'
import { useNavigate } from 'react-router-dom'

function EmployeeList() {
  const [employees, setEmployees] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [isCreateDrawerOpen, setIsCreateDrawerOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState(null)
  const [saving, setSaving] = useState(false)
  const [actionError, setActionError] = useState('')
  const navigate = useNavigate()

  // Logged-in user permissions
  let authUser = {}
  try {
    authUser = JSON.parse(sessionStorage.getItem('authUser') || '{}')
  } catch {
    authUser = {}
  }

  const permissions = Array.isArray(authUser.permissions)
    ? authUser.permissions.map(permission => String(permission).trim().toLowerCase())
    : []

  const canCreate = permissions.includes('employee.create')
  const canEdit = permissions.includes('employee.update')

  const fetchEmployees = async (searchValue = '') => {
    try {
      setLoading(true)
      setError('')
      const data = await getAllEmployees(searchValue)
      setEmployees(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Unable to load employees. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEmployees()
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchEmployees(search.trim())
    }, 400)
    return () => clearTimeout(timer)
  }, [search])

  const getInitials = name => {
    return name
      ?.split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(word => word[0])
      .join('')
      .toUpperCase() || 'U'
  }

  const formatDate = date => {
    if (!date) return ''
    return String(date).split('T')[0]
  }

  const handleEdit = employee => {
    if (!canEdit) return

    setActionError('')
    setEditingEmployee({
      employeeId: employee.employeeId,
      empCode: employee.empCode || '',
      fullName: employee.fullName || '',
      contactNo: employee.contactNo || '',
      joiningDate: formatDate(employee.joiningDate),
      bankAccountNo: employee.bankAccountNo || '',
      ifscCode: employee.ifscCode || '',
      address: employee.address || '',
      photoFileUrl: employee.photoFileUrl || '',
      passbookFileUrl: employee.passbookFileUrl || '',
    })
  }

  const handleFieldChange = e => {
    const { name, value } = e.target
    setEditingEmployee(prev => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleUpdate = async e => {
    e.preventDefault()
    setActionError('')

    if (!canEdit) return

    if (!editingEmployee?.fullName?.trim()) {
      setActionError('Employee name is required.')
      return
    }

    try {
      setSaving(true)

      await updateEmployee({
        ...editingEmployee,
        fullName: editingEmployee.fullName.trim(),
        empCode: editingEmployee.empCode.trim(),
        contactNo: editingEmployee.contactNo.trim() || null,
        joiningDate: editingEmployee.joiningDate || null,
        bankAccountNo: editingEmployee.bankAccountNo.trim() || null,
        ifscCode: editingEmployee.ifscCode.trim().toUpperCase() || null,
        address: editingEmployee.address.trim() || null,
      })

      setEditingEmployee(null)
      await fetchEmployees(search.trim())
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Unable to update employee.'
      )
    } finally {
      setSaving(false)
    }
  }

  const closeEditModal = () => {
    if (!saving) {
      setEditingEmployee(null)
      setActionError('')
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Employees</h1>
          <p>Manage and monitor your workforce.</p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={() => fetchEmployees(search.trim())}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => setIsCreateDrawerOpen(true)}
              style={stylesAddButton}
            >
              <Plus size={17} />
              Add Employee
            </button>
          )}
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by name or employee code..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className={styles.employeeCount}>
          <Users size={17} />
          <span>{employees.length} Employees</span>
        </div>
      </div>

      {actionError && !editingEmployee && (
        <div role="alert" style={{ color: '#dc2626', fontSize: '13px' }}>
          {actionError}
        </div>
      )}

      <div className={styles.tableCard}>
        {loading ? (
          <div className={styles.stateMessage}>
            <RefreshCw className={styles.loader} size={24} />
            <p>Loading employees...</p>
          </div>
        ) : error ? (
          <div className={styles.stateMessage}>
            <AlertCircle size={25} color="#dc2626" />
            <p>{error}</p>
            <button type="button" onClick={() => fetchEmployees(search.trim())}>
              Try Again
            </button>
          </div>
        ) : employees.length === 0 ? (
          <div className={styles.stateMessage}>
            <Users size={30} />
            <h3>No employees found</h3>
            <p>Try another search or check your employee records.</p>
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>EMPLOYEE</th>
                  <th>EMPLOYEE CODE</th>
                  <th>CONTACT</th>
                  <th>JOINING DATE</th>
                  <th>ADDRESS</th>
                  {canEdit && <th>ACTIONS</th>}
                </tr>
              </thead>

              <tbody>
                {employees.map(employee => (
                  <tr key={employee.employeeId}>
                    <td>
                      <div className={styles.employeeInfo}>
                        <div className={styles.avatar}>
                          {getInitials(employee.fullName)}
                        </div>

                        <div className={styles.employeeName}>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/employees/${employee.employeeId}`, {
                                state: { employeeName: employee.fullName },
                              })
                            }
                            style={employeeNameButtonStyle}
                          >
                            {employee.fullName}
                          </button>
                          <span>ID: {employee.employeeId}</span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className={styles.empCode}>
                        {employee.empCode || '-'}
                      </span>
                    </td>

                    <td>{employee.contactNo || '-'}</td>

                    <td>
                      {employee.joiningDate
                        ? new Date(
                            `${formatDate(employee.joiningDate)}T00:00:00`
                          ).toLocaleDateString('en-IN')
                        : '-'}
                    </td>

                    <td>
                      <span className={styles.address}>
                        {employee.address || '-'}
                      </span>
                    </td>

                    {canEdit && (
                      <td>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.actionButton}
                            onClick={() => handleEdit(employee)}
                            title="Edit employee"
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canCreate && (
        <EmployeeCreateDrawer
          isOpen={isCreateDrawerOpen}
          onClose={() => setIsCreateDrawerOpen(false)}
          onCreated={() => fetchEmployees(search.trim())}
        />
      )}

      {/* Redesigned Edit Employee Modal */}
      {editingEmployee && canEdit && (
        <div style={modalStyles.overlay} onClick={closeEditModal}>
          <form
            onSubmit={handleUpdate}
            style={modalStyles.modal}
            onClick={e => e.stopPropagation()}
          >
            <div style={modalStyles.modalHeader}>
              <div>
                <span style={modalStyles.eyebrow}>EMPLOYEE MANAGEMENT</span>
                <h2 style={modalStyles.title}>Edit Employee</h2>
                <p style={modalStyles.subtitle}>
                  Update employee details and save your changes.
                </p>
              </div>

              <div style={modalStyles.headerActions}>
                <span style={modalStyles.employeeId}>
                  ID: {editingEmployee.employeeId}
                </span>

                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={saving}
                  aria-label="Close edit employee form"
                  style={modalStyles.closeButton}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div style={modalStyles.sectionTitle}>Basic Information</div>

            <div style={modalStyles.grid}>
              <label style={modalStyles.field}>
                Employee Code
                <input
                  style={modalStyles.input}
                  name="empCode"
                  value={editingEmployee.empCode}
                  onChange={handleFieldChange}
                  maxLength={50}
                />
              </label>

              <label style={modalStyles.field}>
                Employee Name <span style={modalStyles.required}>*</span>
                <input
                  style={modalStyles.input}
                  name="fullName"
                  value={editingEmployee.fullName}
                  onChange={handleFieldChange}
                  maxLength={100}
                  required
                />
              </label>

              <label style={modalStyles.field}>
                Contact Number
                <input
                  style={modalStyles.input}
                  name="contactNo"
                  value={editingEmployee.contactNo}
                  onChange={handleFieldChange}
                  maxLength={13}
                  inputMode="numeric"
                />
              </label>

              <label style={modalStyles.field}>
                Joining Date
                <input
                  style={modalStyles.input}
                  type="date"
                  name="joiningDate"
                  value={editingEmployee.joiningDate}
                  onChange={handleFieldChange}
                />
              </label>
            </div>

            <div style={modalStyles.sectionTitle}>Bank & Address Details</div>

            <div style={modalStyles.grid}>
              <label style={modalStyles.field}>
                Bank Account Number
                <input
                  style={modalStyles.input}
                  name="bankAccountNo"
                  value={editingEmployee.bankAccountNo}
                  onChange={handleFieldChange}
                  maxLength={30}
                />
              </label>

              <label style={modalStyles.field}>
                IFSC Code
                <input
                  style={modalStyles.input}
                  name="ifscCode"
                  value={editingEmployee.ifscCode}
                  onChange={handleFieldChange}
                  maxLength={11}
                />
              </label>

              <label style={{ ...modalStyles.field, gridColumn: '1 / -1' }}>
                Address
                <textarea
                  name="address"
                  value={editingEmployee.address}
                  onChange={handleFieldChange}
                  maxLength={300}
                  rows={3}
                  style={{
                    ...modalStyles.input,
                    minHeight: '90px',
                    resize: 'vertical',
                  }}
                />
              </label>
            </div>

            {actionError && (
              <div role="alert" style={modalStyles.error}>
                <AlertCircle size={16} />
                {actionError}
              </div>
            )}

            <div style={modalStyles.footer}>
              <button
                type="button"
                onClick={closeEditModal}
                disabled={saving}
                style={modalStyles.cancel}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={saving}
                style={{
                  ...modalStyles.save,
                  opacity: saving ? 0.7 : 1,
                  cursor: saving ? 'not-allowed' : 'pointer',
                }}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

const stylesAddButton = {
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '10px 16px',
  border: 'none',
  borderRadius: '10px',
  background: '#1e3a8a',
  color: '#ffffff',
  fontWeight: 600,
  cursor: 'pointer',
}

const employeeNameButtonStyle = {
  border: 'none',
  background: 'none',
  padding: 0,
  color: '#1e3a8a',
  fontWeight: 600,
  cursor: 'pointer',
  textAlign: 'left',
  fontSize: 'inherit',
}

const modalStyles = {
  overlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 1000,
    background: 'rgba(15, 23, 42, 0.62)',
    backdropFilter: 'blur(5px)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '18px',
  },

  modal: {
    width: '100%',
    maxWidth: '760px',
    maxHeight: '92vh',
    overflowY: 'auto',
    padding: '28px',
    borderRadius: '20px',
    border: '1px solid #e2e8f0',
    background: '#ffffff',
    boxShadow: '0 28px 80px rgba(15, 23, 42, 0.28)',
  },

  modalHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: '14px',
    paddingBottom: '20px',
    marginBottom: '22px',
    borderBottom: '1px solid #e8edf5',
  },

  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },

  eyebrow: {
    display: 'block',
    marginBottom: '7px',
    color: '#64748b',
    fontSize: '10px',
    fontWeight: 800,
    letterSpacing: '1.4px',
  },

  title: {
    margin: 0,
    color: '#0f172a',
    fontSize: '24px',
    fontWeight: 750,
  },

  subtitle: {
    margin: '7px 0 0',
    color: '#64748b',
    fontSize: '13px',
  },

  employeeId: {
    padding: '8px 12px',
    borderRadius: '999px',
    background: '#eff6ff',
    color: '#1d4ed8',
    fontSize: '12px',
    fontWeight: 700,
    whiteSpace: 'nowrap',
  },

  closeButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '36px',
    height: '36px',
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    background: '#ffffff',
    color: '#475569',
    cursor: 'pointer',
  },

  sectionTitle: {
    margin: '4px 0 14px',
    color: '#0f172a',
    fontSize: '14px',
    fontWeight: 750,
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '17px',
    marginBottom: '24px',
  },

  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    color: '#334155',
    fontSize: '12px',
    fontWeight: 700,
  },

  required: {
    display: 'inline',
    color: '#dc2626',
  },

  input: {
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '43px',
    padding: '10px 12px',
    border: '1px solid #cbd5e1',
    borderRadius: '9px',
    outline: 'none',
    background: '#f8fafc',
    color: '#0f172a',
    fontSize: '14px',
    fontWeight: 400,
    fontFamily: 'inherit',
  },

  error: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginTop: '4px',
    padding: '11px 12px',
    borderRadius: '9px',
    background: '#fef2f2',
    color: '#b91c1c',
    fontSize: '13px',
  },

  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: '10px',
    marginTop: '24px',
    paddingTop: '20px',
    borderTop: '1px solid #e8edf5',
  },

  cancel: {
    padding: '11px 18px',
    border: '1px solid #cbd5e1',
    borderRadius: '9px',
    background: '#ffffff',
    color: '#334155',
    fontWeight: 650,
    cursor: 'pointer',
  },

  save: {
    padding: '11px 20px',
    border: 'none',
    borderRadius: '9px',
    background: '#1e3a8a',
    color: '#ffffff',
    fontWeight: 700,
    cursor: 'pointer',
    boxShadow: '0 5px 14px rgba(30, 58, 138, 0.2)',
  },
}

export default EmployeeList
