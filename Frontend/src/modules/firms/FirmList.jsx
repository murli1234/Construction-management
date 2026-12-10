import { useEffect, useState } from 'react'
import {
  Building2,
  Search,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  X,
  Phone,
  MapPin,
  FileText,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

import {
  getAllFirms,
  createFirm,
  updateFirm,
  deleteFirm,
} from './firmService'

import styles from './FirmList.module.css'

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

function FirmList() {
  const [firms, setFirms] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const [pageError, setPageError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingFirm, setEditingFirm] = useState(null)

  const [form, setForm] = useState({
    firmName: '',
    firmAddress: '',
    firmContactNo: '',
    gstNo: '',
  })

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

  const canView = permissions.includes('firm.view')
  const canCreate = permissions.includes('firm.create')
  const canEdit = permissions.includes('firm.update')
  const canDelete = permissions.includes('firm.delete')

  // Load firms
  useEffect(() => {
    if (!canView) {
      setLoading(false)
      return
    }

    let cancelled = false

    const timer = setTimeout(async () => {
      try {
        setLoading(true)
        setPageError()
        setActionError()

        const data = await getAllFirms(search.trim())

        if (!cancelled) {
          setFirms(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        if (!cancelled) {
          setPageError(
            getErrorMessage(error, 'Unable to load firms. Please try again.')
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

  const updateField = event => {
    const { name, value } = event.target

    setForm(previous => ({
      ...previous,
      [name]: value,
    }))

    setModalError('')
  }

  const openCreateModal = () => {
    if (!canCreate) return

    setEditingFirm(null)

    setForm({
      firmName: '',
      firmAddress: '',
      firmContactNo: '',
      gstNo: '',
    })

    setModalError('')
    setActionError('')
    setSuccessMessage('')
    setModalOpen(true)
  }

  const openEditModal = firm => {
    if (!canEdit) return

    setEditingFirm(firm)

    setForm({
      firmName: firm.firmName || '',
      firmAddress: firm.firmAddress || '',
      firmContactNo: firm.firmContactNo || '',
      gstNo: firm.gstNo || '',
    })

    setModalError('')
    setActionError('')
    setSuccessMessage('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return

    setModalOpen(false)
    setEditingFirm(null)
    setModalError('')
  }

  // Frontend validations matching FirmDto
  const validateForm = () => {
    const name = form.firmName.trim()
    const address = form.firmAddress.trim()
    const contact = form.firmContactNo.trim()
    const gst = form.gstNo.trim().toUpperCase()

    if (!name) {
      return 'Firm name is required'
    }

    if (name.length > 100) {
      return 'Firm name can be maximum 100 characters'
    }

    if (address.length > 200) {
      return 'Address can be maximum 200 characters'
    }

    if (contact.length > 13) {
      return 'Contact number can be maximum 13 characters'
    }

    if (contact && !/^(?:\+91)?[0-9]{10}$/.test(contact)) {
      return 'Enter a valid 10 digit contact number (optionally with +91)'
    }

    if (gst.length > 15) {
      return 'GST number can be maximum 15 characters'
    }

    if (
      gst &&
      !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gst)
    ) {
      return 'Enter a valid 15 character GST number'
    }

    return ''
  }

  const handleSave = async event => {
    event.preventDefault()
    setModalError('')

    if (editingFirm && !canEdit) return
    if (!editingFirm && !canCreate) return

    const validationError = validateForm()

    if (validationError) {
      setModalError(validationError)
      return
    }

    const firmData = {
      firmId: editingFirm?.firmId || 0,
      firmName: form.firmName.trim(),
      firmAddress: form.firmAddress.trim() || null,
      firmContactNo: form.firmContactNo.trim() || null,
      gstNo: form.gstNo.trim().toUpperCase() || null,
    }

    try {
      setSaving(true)
      setSuccessMessage('')
      setActionError('')

      if (editingFirm) {
        await updateFirm(firmData)
        setSuccessMessage('Firm updated successfully.')
      } else {
        await createFirm(firmData)
        setSuccessMessage('Firm created successfully.')
      }

      setModalOpen(false)
      setEditingFirm(null)

      setForm({
        firmName: '',
        firmAddress: '',
        firmContactNo: '',
        gstNo: '',
      })

      setRefreshKey(previous => previous + 1)
    } catch (error) {
      setModalError(
        getErrorMessage(
          error,
          editingFirm ? 'Unable to update firm.' : 'Unable to create firm.'
        )
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async firm => {
    if (!canDelete) return

    const confirmed = window.confirm(
      `Are you sure you want to delete "${firm.firmName}"?`
    )

    if (!confirmed) return

    try {
      setDeletingId(firm.firmId)
      setActionError('')
      setSuccessMessage('')

      await deleteFirm(firm.firmId, firm.firmName)

      setSuccessMessage('Firm deleted successfully.')
      setRefreshKey(previous => previous + 1)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'Unable to delete firm.'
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
          <p>You do not have permission to view firms.</p>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.pageHeader}>
        <div className={styles.heading}>
          <div className={styles.headingIcon}>
            <Building2 size={23} />
          </div>

          <div>
            <h1>Firms</h1>
            <p>Manage your company and business details.</p>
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
              Add Firm
            </button>
          )}
        </div>
      </div>

      {/* Summary and Search */}
      <div className={styles.toolbar}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon}>
            <Building2 size={20} />
          </div>

          <div>
            <span>Total Firms</span>
            <strong>{firms.length}</strong>
          </div>
        </div>

        <div className={styles.searchBox}>
          <Search size={18} />

          <input
            type="text"
            placeholder="Search firm by name..."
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

      {/* Success */}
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

      {/* Firm Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <div>
            <h2>All Firms</h2>
            <p>View and manage your registered firms.</p>
          </div>

          <span className={styles.countBadge}>
            {firms.length} {firms.length === 1 ? 'Firm' : 'Firms'}
          </span>
        </div>

        {loading ? (
          <div className={styles.stateMessage}>
            <RefreshCw size={25} className={styles.spinning} />
            <p>Loading firms...</p>
          </div>
        ) : pageError ? (
          <div className={styles.stateMessage}>
            <AlertCircle size={28} className={styles.errorIcon} />
            <h3>Unable to load firms</h3>
            <p>{pageError}</p>

            <button
              type="button"
              className={styles.retryButton}
              onClick={handleRefresh}
            >
              Try Again
            </button>
          </div>
        ) : firms.length === 0 ? (
          <div className={styles.stateMessage}>
            <div className={styles.emptyIcon}>
              <Building2 size={30} />
            </div>

            <h3>{search ? 'No matching firms found' : 'No firms added yet'}</h3>

            <p>
              {search
                ? 'Try another firm name.'
                : 'Add your first firm to get started.'}
            </p>

            {!search && canCreate && (
              <button
                type="button"
                className={styles.addButton}
                onClick={openCreateModal}
              >
                <Plus size={17} />
                Add First Firm
              </button>
            )}
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>FIRM ID</th>
                  <th>FIRM NAME</th>
                  <th>CONTACT</th>
                  <th>GST NUMBER</th>
                  <th>ADDRESS</th>
                  {showActions && <th>ACTIONS</th>}
                </tr>
              </thead>

              <tbody>
                {firms.map(firm => (
                  <tr key={firm.firmId}>
                    <td>
                      <span className={styles.firmId}>
                        #{firm.firmId}
                      </span>
                    </td>

                    <td>
                      <div className={styles.firmInfo}>
                        <div className={styles.firmIcon}>
                          <Building2 size={18} />
                        </div>

                        <span className={styles.firmName}>
                          {firm.firmName}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className={styles.detailText}>
                        {firm.firmContactNo || '-'}
                      </span>
                    </td>

                    <td>
                      {firm.gstNo ? (
                        <span className={styles.gstBadge}>
                          {firm.gstNo}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>

                    <td>
                      <span className={styles.address}>
                        {firm.firmAddress || '-'}
                      </span>
                    </td>

                    {showActions && (
                      <td>
                        <div className={styles.actions}>
                          {canEdit && (
                            <button
                              type="button"
                              className={styles.editButton}
                              onClick={() => openEditModal(firm)}
                              title="Edit firm"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              className={styles.deleteButton}
                              onClick={() => handleDelete(firm)}
                              disabled={deletingId === firm.firmId}
                              title="Delete firm"
                            >
                              <Trash2 size={14} />
                              {deletingId === firm.firmId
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
                  <Building2 size={21} />
                </div>

                <div>
                  <span className={styles.eyebrow}>FIRM MANAGEMENT</span>

                  <h2>
                    {editingFirm ? 'Edit Firm' : 'Add New Firm'}
                  </h2>

                  <p>
                    {editingFirm
                      ? 'Update your firm information.'
                      : 'Enter your firm details below.'}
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
              {editingFirm && (
                <div className={styles.idInfo}>
                  Firm ID: <strong>#{editingFirm.firmId}</strong>
                </div>
              )}

              {/* Firm Name */}
              <div className={styles.fieldGroup}>
                <label htmlFor="firmName" className={styles.fieldLabel}>
                  Firm Name <span>*</span>
                </label>

                <input
                  id="firmName"
                  name="firmName"
                  type="text"
                  className={styles.fieldInput}
                  placeholder="Enter firm name"
                  value={form.firmName}
                  onChange={updateField}
                  maxLength={100}
                  autoFocus
                  required
                />

                <div className={styles.inputFooter}>
                  <span>Firm name is required.</span>
                  <span>{form.firmName.length}/100</span>
                </div>
              </div>

              {/* Address */}
              <div className={styles.fieldGroup}>
                <label htmlFor="firmAddress" className={styles.fieldLabel}>
                  Firm Address
                </label>

                <textarea
                  id="firmAddress"
                  name="firmAddress"
                  className={styles.fieldInput}
                  placeholder="Enter firm address"
                  value={form.firmAddress}
                  onChange={updateField}
                  maxLength={200}
                  rows={3}
                />

                <div className={styles.inputFooter}>
                  <span>Optional</span>
                  <span>{form.firmAddress.length}/200</span>
                </div>
              </div>

              {/* Contact */}
              <div className={styles.fieldGroup}>
                <label htmlFor="firmContactNo" className={styles.fieldLabel}>
                  Contact Number
                </label>

                <div className={styles.inputWithIcon}>
                  <Phone size={16} />

                  <input
                    id="firmContactNo"
                    name="firmContactNo"
                    type="tel"
                    className={styles.fieldInput}
                    placeholder="9876543210 or +919876543210"
                    value={form.firmContactNo}
                    onChange={updateField}
                    maxLength={13}
                  />
                </div>

                <div className={styles.inputFooter}>
                  <span>10 digits, optionally with +91.</span>
                  <span>{form.firmContactNo.length}/13</span>
                </div>
              </div>

              {/* GST */}
              <div className={styles.fieldGroup}>
                <label htmlFor="gstNo" className={styles.fieldLabel}>
                  GST Number
                </label>

                <div className={styles.inputWithIcon}>
                  <FileText size={16} />

                  <input
                    id="gstNo"
                    name="gstNo"
                    type="text"
                    className={styles.fieldInput}
                    placeholder="Enter 15 character GST number"
                    value={form.gstNo}
                    onChange={event => {
                      setForm(previous => ({
                        ...previous,
                        gstNo: event.target.value.toUpperCase(),
                      }))
                      setModalError('')
                    }}
                    maxLength={15}
                  />
                </div>

                <div className={styles.inputFooter}>
                  <span>Optional, 15 characters.</span>
                  <span>{form.gstNo.length}/15</span>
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
                    {editingFirm ? <Pencil size={16} /> : <Plus size={17} />}
                    {editingFirm ? 'Save Changes' : 'Create Firm'}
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

export default FirmList