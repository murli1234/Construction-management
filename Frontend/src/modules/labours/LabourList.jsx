import { useEffect, useState } from 'react'
import {
  Users,
  Search,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  X,
  CalendarDays,
  Phone,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

import {
  getAllLabours,
  createLabour,
  updateLabour,
  deleteLabour,
} from './labourService'

import styles from './LabourList.module.css'

function getErrorMessage(error, fallback) {
  const data = error.response?.data

  if (typeof data === 'string' && data.trim()) return data
  if (data?.message) return data.message

  if (data?.errors) {
    return Object.values(data.errors).flat().join(' ')
  }

  if (data?.title) return data.title

  return fallback
}

function formatDate(date) {
  if (!date) return '-'

  const value = String(date).split('T')[0]
  const parts = value.split('-')

  if (parts.length !== 3) return value

  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function LabourList() {
  const [labours, setLabours] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const [pageError, setPageError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingLabour, setEditingLabour] = useState(null)
  const [labourName, setLabourName] = useState('')
  const [registrationDate, setRegistrationDate] = useState('')
  const [mobile, setMobile] = useState('')
  const [modalError, setModalError] = useState('')

  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)

  // Logged-in user permissions
  let authUser = {}

  try {
    authUser = JSON.parse(sessionStorage.getItem('authUser') || '{}')
  } catch {
    authUser = {}
  }

  const permissions = Array.isArray(authUser.permissions)
    ? authUser.permissions.map(permission =>
        String(permission).trim().toLowerCase()
      )
    : []

  const canView = permissions.includes('labour.view')
  const canCreate = permissions.includes('labour.create')
  const canEdit = permissions.includes('labour.update')
  const canDelete = permissions.includes('labour.delete')

  // Load labours and search
  useEffect(() => {
    if (!canView) {
      setLoading(false)
      return
    }

    let cancelled = false

    const timer = setTimeout(async () => {
      try {
        setLoading(true)
        setPageError('')
        setActionError('')

        const data = await getAllLabours(search.trim())

        if (!cancelled) {
          setLabours(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        if (!cancelled) {
          setPageError(
            getErrorMessage(
              error,
              'Unable to load labours. Please try again.'
            )
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }, search.trim() ? 350 : 0)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [search, refreshKey, canView])

  const resetForm = () => {
    setLabourName('')
    setRegistrationDate('')
    setMobile('')
    setModalError('')
  }

  const openCreateModal = () => {
    if (!canCreate) return

    setEditingLabour(null)
    resetForm()
    setActionError('')
    setSuccessMessage('')
    setModalOpen(true)
  }

  const openEditModal = labour => {
    if (!canEdit) return

    setEditingLabour(labour)
    setLabourName(labour.labourName || '')
    setRegistrationDate(
      labour.registrationDate
        ? String(labour.registrationDate).split('T')[0]
        : ''
    )
    setMobile(labour.mobile || '')
    setModalError('')
    setActionError('')
    setSuccessMessage('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return

    setModalOpen(false)
    setEditingLabour(null)
    resetForm()
  }

  const handleSave = async event => {
    event.preventDefault()
    setModalError('')

    const trimmedName = labourName.trim()
    const trimmedMobile = mobile.trim()

    // Frontend validations matching backend
    if (!trimmedName) {
      setModalError('Labour name is required')
      return
    }

    if (trimmedName.length > 50) {
      setModalError('Labour name can be maximum 50 characters')
      return
    }

    if (
      trimmedMobile &&
      trimmedMobile.length > 13
    ) {
      setModalError('Mobile number can be maximum 13 characters')
      return
    }

    if (
      trimmedMobile &&
      !/^(\+91)?[0-9]{10}$/.test(trimmedMobile)
    ) {
      setModalError(
        'Enter a valid 10 digit mobile number (optionally with +91)'
      )
      return
    }

    if (editingLabour && !canEdit) return
    if (!editingLabour && !canCreate) return

    const labourData = {
      labourId: editingLabour?.labourId || 0,
      labourName: trimmedName,
      registrationDate: registrationDate || null,
      mobile: trimmedMobile || null,
    }

    try {
      setSaving(true)
      setSuccessMessage('')
      setActionError('')

      if (editingLabour) {
        await updateLabour(labourData)
        setSuccessMessage('Labour updated successfully.')
      } else {
        await createLabour(labourData)
        setSuccessMessage('Labour registered successfully.')
      }

      setModalOpen(false)
      setEditingLabour(null)
      resetForm()
      setRefreshKey(previous => previous + 1)
    } catch (error) {
      setModalError(
        getErrorMessage(
          error,
          editingLabour
            ? 'Unable to update labour.'
            : 'Unable to register labour.'
        )
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async labour => {
    if (!canDelete) return

    const confirmed = window.confirm(
      `Are you sure you want to delete "${labour.labourName}"?`
    )

    if (!confirmed) return

    try {
      setDeletingId(labour.labourId)
      setActionError('')
      setSuccessMessage('')

      await deleteLabour(labour.labourId)

      setSuccessMessage('Labour deleted successfully.')
      setRefreshKey(previous => previous + 1)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'Unable to delete labour.'
        )
      )
    } finally {
      setDeletingId(null)
    }
  }

  const handleRefresh = () => {
    setPageError('')
    setActionError('')
    setSuccessMessage('')
    setRefreshKey(previous => previous + 1)
  }

  const showActions = canEdit || canDelete

  if (!canView) {
    return (
      <div className={styles.page}>
        <div className={styles.accessDenied}>
          <AlertCircle size={30} />
          <h2>Access Denied</h2>
          <p>You do not have permission to view labours.</p>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      {/* Page Header */}
      <div className={styles.pageHeader}>
        <div className={styles.heading}>
          <div className={styles.headingIcon}>
            <Users size={23} />
          </div>

          <div>
            <h1>Labour Registration</h1>
            <p>Register and manage your construction workforce.</p>
          </div>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? styles.spinning : ''}
            />
            Refresh
          </button>

          {canCreate && (
            <button
              type="button"
              className={styles.addButton}
              onClick={openCreateModal}
            >
              <Plus size={18} />
              Register Labour
            </button>
          )}
        </div>
      </div>

      {/* Summary and Search */}
      <div className={styles.toolbar}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon}>
            <Users size={20} />
          </div>

          <div>
            <span>Total Registered Labour</span>
            <strong>{labours.length}</strong>
          </div>
        </div>

        <div className={styles.searchBox}>
          <Search size={18} />

          <input
            type="text"
            placeholder="Search labour by name..."
            value={search}
            onChange={event => setSearch(event.target.value)}
          />

          {search && (
            <button
              type="button"
              className={styles.clearSearch}
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className={styles.successMessage} role="status">
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>

          <button
            type="button"
            onClick={() => setSuccessMessage('')}
            aria-label="Dismiss message"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Action Error */}
      {actionError && (
        <div className={styles.errorMessage} role="alert">
          <AlertCircle size={18} />
          <span>{actionError}</span>

          <button
            type="button"
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Labour Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <div>
            <h2>Registered Labour</h2>
            <p>View and manage your registered workforce.</p>
          </div>

          <span className={styles.countBadge}>
            {labours.length} {labours.length === 1 ? 'Labour' : 'Labours'}
          </span>
        </div>

        {loading ? (
          <div className={styles.stateMessage}>
            <RefreshCw size={25} className={styles.spinning} />
            <p>Loading labour records...</p>
          </div>
        ) : pageError ? (
          <div className={styles.stateMessage}>
            <AlertCircle size={28} className={styles.errorIcon} />
            <h3>Unable to load labour records</h3>
            <p>{pageError}</p>

            <button
              type="button"
              className={styles.retryButton}
              onClick={handleRefresh}
            >
              Try Again
            </button>
          </div>
        ) : labours.length === 0 ? (
          <div className={styles.stateMessage}>
            <div className={styles.emptyIcon}>
              <Users size={30} />
            </div>

            <h3>
              {search
                ? 'No matching labour found'
                : 'No labour registered yet'}
            </h3>

            <p>
              {search
                ? 'Try another labour name.'
                : 'Register your first labour to get started.'}
            </p>

            {!search && canCreate && (
              <button
                type="button"
                className={styles.addButton}
                onClick={openCreateModal}
              >
                <Plus size={17} />
                Register First Labour
              </button>
            )}
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>LABOUR ID</th>
                  <th>LABOUR NAME</th>
                  <th>REGISTRATION DATE</th>
                  <th>MOBILE NUMBER</th>
                  {showActions && <th>ACTIONS</th>}
                </tr>
              </thead>

              <tbody>
                {labours.map(labour => (
                  <tr key={labour.labourId}>
                    <td>
                      <span className={styles.labourId}>
                        #{labour.labourId}
                      </span>
                    </td>

                    <td>
                      <div className={styles.labourInfo}>
                        <div className={styles.labourAvatar}>
                          {labour.labourName
                            ?.trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map(word => word[0]?.toUpperCase())
                            .join('') || 'L'}
                        </div>

                        <span className={styles.labourName}>
                          {labour.labourName}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className={styles.dateText}>
                        {formatDate(labour.registrationDate)}
                      </span>
                    </td>

                    <td>
                      <span className={styles.mobileText}>
                        {labour.mobile || '-'}
                      </span>
                    </td>

                    {showActions && (
                      <td>
                        <div className={styles.actions}>
                          {canEdit && (
                            <button
                              type="button"
                              className={styles.editButton}
                              onClick={() => openEditModal(labour)}
                              title="Edit labour"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              className={styles.deleteButton}
                              onClick={() => handleDelete(labour)}
                              disabled={deletingId === labour.labourId}
                              title="Delete labour"
                            >
                              <Trash2 size={14} />
                              {deletingId === labour.labourId
                                ? 'Deleting...'
                                : 'Delete'}
                            </button>
                          )}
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <form
            className={styles.modal}
            onSubmit={handleSave}
            onClick={event => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalTitleGroup}>
                <div className={styles.modalIcon}>
                  <Users size={21} />
                </div>

                <div>
                  <span className={styles.eyebrow}>
                    LABOUR MANAGEMENT
                  </span>

                  <h2>
                    {editingLabour
                      ? 'Edit Labour Details'
                      : 'New Labour Registration'}
                  </h2>

                  <p>
                    {editingLabour
                      ? 'Update the registered labour information.'
                      : 'Enter the labour details for registration.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={closeModal}
                disabled={saving}
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>

            <div className={styles.formBody}>
              {editingLabour && (
                <div className={styles.idInfo}>
                  Labour ID: <strong>#{editingLabour.labourId}</strong>
                </div>
              )}

              {/* Labour Name */}
              <div className={styles.fieldGroup}>
                <label htmlFor="labourName" className={styles.fieldLabel}>
                  Labour Name <span>*</span>
                </label>

                <input
                  id="labourName"
                  name="labourName"
                  type="text"
                  className={styles.fieldInput}
                  placeholder="Enter full labour name"
                  value={labourName}
                  onChange={event => {
                    setLabourName(event.target.value)
                    setModalError('')
                  }}
                  maxLength={50}
                  autoFocus
                  required
                />

                <div className={styles.inputFooter}>
                  <span>Labour name is required.</span>
                  <span>{labourName.length}/50</span>
                </div>
              </div>

              {/* Registration Date */}
              <div className={styles.fieldGroup}>
                <label
                  htmlFor="registrationDate"
                  className={styles.fieldLabel}
                >
                  Registration Date
                </label>

                <div className={styles.inputWithIcon}>
                  <CalendarDays size={17} />

                  <input
                    id="registrationDate"
                    name="registrationDate"
                    type="date"
                    className={styles.fieldInput}
                    value={registrationDate}
                    onChange={event => {
                      setRegistrationDate(event.target.value)
                      setModalError('')
                    }}
                  />
                </div>

                <div className={styles.inputFooter}>
                  <span>Optional</span>
                  <span />
                </div>
              </div>

              {/* Mobile */}
              <div className={styles.fieldGroup}>
                <label htmlFor="mobile" className={styles.fieldLabel}>
                  Mobile Number
                </label>

                <div className={styles.inputWithIcon}>
                  <Phone size={17} />

                  <input
                    id="mobile"
                    name="mobile"
                    type="tel"
                    className={styles.fieldInput}
                    placeholder="9876543210 or +919876543210"
                    value={mobile}
                    onChange={event => {
                      setMobile(event.target.value)
                      setModalError('')
                    }}
                    maxLength={13}
                    inputMode="tel"
                  />
                </div>

                <div className={styles.inputFooter}>
                  <span>10 digits, optionally with +91.</span>
                  <span>{mobile.length}/13</span>
                </div>
              </div>

              {/* Backend Error */}
              {modalError && (
                <div className={styles.modalError} role="alert">
                  <AlertCircle size={17} />
                  <span>{modalError}</span>
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={closeModal}
                disabled={saving}
              >
                Cancel
              </button>

              <button
                type="submit"
                className={styles.submitButton}
                disabled={saving}
              >
                {saving ? (
                  <>
                    <RefreshCw size={16} className={styles.spinning} />
                    Saving...
                  </>
                ) : (
                  <>
                    {editingLabour
                      ? <Pencil size={16} />
                      : <Plus size={17} />}
                    {editingLabour
                      ? 'Save Changes'
                      : 'Register Labour'}
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default LabourList