import { useEffect, useState } from 'react'
import {
  Building2,
  Search,
  RefreshCw,
  Plus,
  Pencil,
  Trash2,
  X,
  MapPin,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

import {
  getAllSites,
  createSite,
  updateSite,
  deleteSite,
} from './siteService'

import styles from './SiteList.module.css'

function getErrorMessage(error, fallback) {
  const data = error.response?.data

  if (typeof data === 'string' && data.trim()) {
    return data
  }

  if (data?.message) {
    return data.message
  }

  if (data?.errors) {
    return Object.values(data.errors).flat().join(' ')
  }

  if (data?.title) {
    return data.title
  }

  return fallback
}

function SiteList() {
  const [sites, setSites] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  const [pageError, setPageError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [modalOpen, setModalOpen] = useState(false)
  const [editingSite, setEditingSite] = useState(null)
  const [siteName, setSiteName] = useState('')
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

  const canView = permissions.includes('site.view')
  const canCreate = permissions.includes('site.create')
  const canEdit = permissions.includes('site.update')
  const canDelete = permissions.includes('site.delete')

  // Load sites and search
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

        const data = await getAllSites(search.trim())

        if (!cancelled) {
          setSites(Array.isArray(data) ? data : [])
        }
      } catch (error) {
        if (!cancelled) {
          setPageError(
            getErrorMessage(
              error,
              'Unable to load sites. Please try again.'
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

  const openCreateModal = () => {
    if (!canCreate) return

    setEditingSite(null)
    setSiteName('')
    setModalError('')
    setActionError('')
    setSuccessMessage('')
    setModalOpen(true)
  }

  const openEditModal = site => {
    if (!canEdit) return

    setEditingSite(site)
    setSiteName(site.siteName || '')
    setModalError('')
    setActionError('')
    setSuccessMessage('')
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return

    setModalOpen(false)
    setEditingSite(null)
    setSiteName('')
    setModalError('')
  }

  const handleSave = async event => {
    event.preventDefault()
    setModalError('')

    const trimmedName = siteName.trim()

    // Frontend validation matching backend
    if (!trimmedName) {
      setModalError('Site name is required.')
      return
    }

    if (trimmedName.length > 100) {
      setModalError('Site name cannot exceed 100 characters.')
      return
    }

    if (editingSite && !canEdit) return
    if (!editingSite && !canCreate) return

    try {
      setSaving(true)
      setSuccessMessage('')
      setActionError('')

      if (editingSite) {
        await updateSite(editingSite.siteId, trimmedName)
        setSuccessMessage('Site updated successfully.')
      } else {
        await createSite(trimmedName)
        setSuccessMessage('Site created successfully.')
      }

      setModalOpen(false)
      setEditingSite(null)
      setSiteName('')
      setRefreshKey(previous => previous + 1)
    } catch (error) {
      setModalError(
        getErrorMessage(
          error,
          editingSite
            ? 'Unable to update site.'
            : 'Unable to create site.'
        )
      )
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async site => {
    if (!canDelete) return

    const confirmed = window.confirm(
      `Are you sure you want to delete "${site.siteName}"?`
    )

    if (!confirmed) return

    try {
      setDeletingId(site.siteId)
      setActionError('')
      setSuccessMessage('')

      await deleteSite(site.siteId, site.siteName)

      setSuccessMessage('Site deleted successfully.')
      setRefreshKey(previous => previous + 1)
    } catch (error) {
      setActionError(
        getErrorMessage(
          error,
          'Unable to delete site.'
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
          <p>You do not have permission to view sites.</p>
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
            <Building2 size={23} />
          </div>

          <div>
            <h1>Sites</h1>
            <p>Manage your construction sites from one place.</p>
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
              Add Site
            </button>
          )}
        </div>
      </div>

      {/* Summary and Search */}
      <div className={styles.toolbar}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryIcon}>
            <MapPin size={20} />
          </div>

          <div>
            <span>Total Sites</span>
            <strong>{sites.length}</strong>
          </div>
        </div>

        <div className={styles.searchBox}>
          <Search size={18} />
          <input
            type="text"
            placeholder="Search site by name..."
            value={search}
            onChange={event => setSearch(event.target.value)}
            maxLength={100}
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

      {/* Sites Table */}
      <div className={styles.tableCard}>
        <div className={styles.tableHeader}>
          <div>
            <h2>All Sites</h2>
            <p>View and manage your registered sites.</p>
          </div>

          <span className={styles.countBadge}>
            {sites.length} {sites.length === 1 ? 'Site' : 'Sites'}
          </span>
        </div>

        {loading ? (
          <div className={styles.stateMessage}>
            <RefreshCw size={25} className={styles.spinning} />
            <p>Loading sites...</p>
          </div>
        ) : pageError ? (
          <div className={styles.stateMessage}>
            <AlertCircle size={28} className={styles.errorIcon} />
            <h3>Unable to load sites</h3>
            <p>{pageError}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={handleRefresh}
            >
              Try Again
            </button>
          </div>
        ) : sites.length === 0 ? (
          <div className={styles.stateMessage}>
            <div className={styles.emptyIcon}>
              <Building2 size={30} />
            </div>

            <h3>{search ? 'No matching sites found' : 'No sites added yet'}</h3>

            <p>
              {search
                ? 'Try another site name.'
                : 'Add your first construction site to get started.'}
            </p>

            {!search && canCreate && (
              <button
                type="button"
                className={styles.addButton}
                onClick={openCreateModal}
              >
                <Plus size={17} />
                Add First Site
              </button>
            )}
          </div>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>SITE ID</th>
                  <th>SITE NAME</th>
                  <th>STATUS</th>
                  {showActions && <th className={styles.actionsHeading}>ACTIONS</th>}
                </tr>
              </thead>

              <tbody>
                {sites.map(site => (
                  <tr key={site.siteId}>
                    <td>
                      <span className={styles.siteId}>
                        #{site.siteId}
                      </span>
                    </td>

                    <td>
                      <div className={styles.siteInfo}>
                        <div className={styles.siteIcon}>
                          <Building2 size={18} />
                        </div>
                        <span className={styles.siteName}>
                          {site.siteName}
                        </span>
                      </div>
                    </td>

                    <td>
                      <span className={styles.activeBadge}>
                        <span />
                        Active
                      </span>
                    </td>

                    {showActions && (
                      <td>
                        <div className={styles.actions}>
                          {canEdit && (
                            <button
                              type="button"
                              className={styles.editButton}
                              onClick={() => openEditModal(site)}
                              title="Edit site"
                            >
                              <Pencil size={14} />
                              Edit
                            </button>
                          )}

                          {canDelete && (
                            <button
                              type="button"
                              className={styles.deleteButton}
                              onClick={() => handleDelete(site)}
                              disabled={deletingId === site.siteId}
                              title="Delete site"
                            >
                              <Trash2 size={14} />
                              {deletingId === site.siteId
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
                  <span className={styles.eyebrow}>SITE MANAGEMENT</span>
                  <h2>{editingSite ? 'Edit Site' : 'Add New Site'}</h2>
                  <p>
                    {editingSite
                      ? 'Update the construction site name.'
                      : 'Enter the details of your new site.'}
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
              {editingSite && (
                <div className={styles.siteIdInfo}>
                  Site ID: <strong>#{editingSite.siteId}</strong>
                </div>
              )}

              <label htmlFor="siteName" className={styles.fieldLabel}>
                Site Name <span>*</span>
              </label>

              <input
                id="siteName"
                name="siteName"
                type="text"
                className={styles.siteInput}
                placeholder="Enter site name"
                value={siteName}
                onChange={event => {
                  setSiteName(event.target.value)
                  setModalError('')
                }}
                maxLength={100}
                autoFocus
                required
              />

              <div className={styles.inputFooter}>
                <span>Site name is required.</span>
                <span>{siteName.length}/100</span>
              </div>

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
                    {editingSite ? <Pencil size={16} /> : <Plus size={17} />}
                    {editingSite ? 'Save Changes' : 'Create Site'}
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

export default SiteList