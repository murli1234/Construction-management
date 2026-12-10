import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  History,
  RefreshCw,
  Search,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Pencil,
  Trash2,
  Undo2,
} from 'lucide-react'

import styles from './AuditLog.module.css'
import auditLogService from './auditLogService'

const PAGE_SIZE = 20

const ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'RESTORE']

// ---------- helpers: tolerate different API field names ----------
const pick = (obj, keys, fallback = '') => {
  for (const key of keys) {
    if (obj?.[key] !== undefined && obj?.[key] !== null && obj?.[key] !== '') {
      return obj[key]
    }
  }
  return fallback
}

const normalizeLog = (log) => ({
  raw: log,
  id: pick(log, ['logId', 'auditLogId', 'auditId', 'id']),
  action: String(pick(log, ['action', 'actionType'], '')).toUpperCase(),
  module: pick(log, ['module', 'moduleName', 'tableName', 'entityName']),
  recordId: pick(log, ['recordId', 'entityId']),
  recordName: pick(log, ['recordName', 'entityDisplayName']),
  user: pick(log, [
    'userName',
    'fullName',
    'actorName',
    'performedBy',
    'userFullName',
    'userId',
    'actorId',
  ]),
  date: pick(log, ['createdAt', 'createdDate', 'timestamp', 'logDate', 'date']),
  details: pick(log, ['details', 'description', 'message']),
  ip: pick(log, ['ipAddress', 'ip']),
  oldValues: pick(log, ['oldValues', 'oldValue', 'oldData', 'before'], null),
  newValues: pick(log, ['newValues', 'newValue', 'newData', 'after'], null),
})

const getItems = (response) => {
  const data = response?.data

  if (Array.isArray(data)) return data

  const candidates = [
    data?.items,
    data?.data,
    data?.records,
    data?.logs,
    data?.results,
    data?.result,
  ]

  for (const item of candidates) {
    if (Array.isArray(item)) return item
  }

  return []
}

const getTotal = (response, itemCount) => {
  const data = response?.data

  const total = pick(
    data,
    ['totalCount', 'totalRecords', 'total', 'totalItems', 'count'],
    null
  )

  return total !== null ? Number(total) : itemCount
}

const parseJson = (value) => {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'object') return value

  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

const formatDate = (value) => {
  if (!value) return '-'

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)

  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const displayValue = (value) => {
  if (value === null || value === undefined || value === '') return '-'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

const actionClass = (action) => {
  switch (action) {
    case 'CREATE':
      return styles.badgeCreate
    case 'UPDATE':
      return styles.badgeUpdate
    case 'DELETE':
      return styles.badgeDelete
    case 'RESTORE':
      return styles.badgeRestore
    default:
      return styles.badgeOther
  }
}

function AuditLog() {
  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)

  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [selected, setSelected] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [restoring, setRestoring] = useState(false)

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

  const canView = hasPermission('audit.view')
  const canRestore = hasPermission('audit.restore')

  const loadLogs = useCallback(async () => {
    if (!canView) {
      setError('You do not have permission to view audit logs.')
      return
    }

    try {
      setLoading(true)
      setError('')

      const response = await auditLogService.getAll({
        search,
        action,
        fromDate,
        toDate,
        page,
        pageSize: PAGE_SIZE,
      })

      const items = getItems(response).map(normalizeLog)

      setLogs(items)
      setTotal(getTotal(response, items.length))
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to load audit logs.'
      )
    } finally {
      setLoading(false)
    }
  }, [canView, search, action, fromDate, toDate, page])

  useEffect(() => {
    loadLogs()
  }, [loadLogs])

  const applyFilter = (setter) => (event) => {
    setter(event.target.value)
    setPage(1)
  }

  const resetFilters = () => {
    setSearch('')
    setAction('')
    setFromDate('')
    setToDate('')
    setPage(1)
  }

  const hasFilters = search || action || fromDate || toDate

  const openDetail = async (log) => {
    setSelected(log)
    setSuccess('')

    try {
      setDetailLoading(true)

      const response = await auditLogService.getById(log.id)

      if (response?.data) {
        setSelected(normalizeLog(response.data))
      }
    } catch {
      // Keep the list row data if detail request fails
    } finally {
      setDetailLoading(false)
    }
  }

  const handleRestore = async (log) => {
    if (!canRestore) return

    const confirmed = window.confirm(
      `Restore ${log.module || 'record'} ${log.recordName || `#${log.recordId}`}?`
    )

    if (!confirmed) return

    try {
      setRestoring(true)
      setError('')
      setSuccess('')

      const response = await auditLogService.restore(log.id)

      setSuccess(response?.data?.message || 'Record restored successfully.')
      setSelected(null)

      await loadLogs()
    } catch (err) {
      setError(
        err.response?.data?.message || 'Failed to restore record.'
      )
      setSelected(null)
    } finally {
      setRestoring(false)
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const firstItem = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastItem = Math.min(page * PAGE_SIZE, total)

  const countOnPage = (name) =>
    logs.filter((log) => log.action === name).length

  // Old vs new comparison rows
  const comparisonRows = useMemo(() => {
    if (!selected) return []

    const oldData = parseJson(selected.oldValues)
    const newData = parseJson(selected.newValues)

    const isObject = (value) =>
      value && typeof value === 'object' && !Array.isArray(value)

    if (!isObject(oldData) && !isObject(newData)) return []

    const keys = [
      ...new Set([
        ...Object.keys(isObject(oldData) ? oldData : {}),
        ...Object.keys(isObject(newData) ? newData : {}),
      ]),
    ]

    return keys.map((key) => {
      const before = isObject(oldData) ? oldData[key] : undefined
      const after = isObject(newData) ? newData[key] : undefined

      return {
        key,
        before,
        after,
        changed: JSON.stringify(before) !== JSON.stringify(after),
      }
    })
  }, [selected])

  const rawOnly = useMemo(() => {
    if (!selected || comparisonRows.length > 0) return null

    const oldData = parseJson(selected.oldValues)
    const newData = parseJson(selected.newValues)

    if (oldData === null && newData === null) return null

    return { oldData, newData }
  }, [selected, comparisonRows])

  if (!canView) {
    return (
      <div className={styles.page}>
        <div className={styles.errorMessage}>
          You do not have permission to view audit logs.
        </div>
      </div>
    )
  }

  return (
    <div className={styles.page}>
      {/* HEADER */}
      <div className={styles.pageHeader}>
        <div>
          <span className={styles.pageLabel}>ADMINISTRATION</span>
          <h1>Audit Log</h1>
          <p>Track who changed what, and when, across the system.</p>
        </div>

        <div className={styles.headerIcon}>
          <History size={26} />
        </div>
      </div>

      {error && <div className={styles.errorMessage}>{error}</div>}
      {success && <div className={styles.successMessage}>{success}</div>}

      {/* SUMMARY */}
      <div className={styles.summaryGrid}>
        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconBlue}`}>
            <History size={20} />
          </div>
          <div>
            <span>Total Logs</span>
            <strong>{total}</strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconGreen}`}>
            <PlusCircle size={20} />
          </div>
          <div>
            <span>Created (this page)</span>
            <strong>{countOnPage('CREATE')}</strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconAmber}`}>
            <Pencil size={20} />
          </div>
          <div>
            <span>Updated (this page)</span>
            <strong>{countOnPage('UPDATE')}</strong>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.summaryIcon} ${styles.iconRed}`}>
            <Trash2 size={20} />
          </div>
          <div>
            <span>Deleted (this page)</span>
            <strong>{countOnPage('DELETE')}</strong>
          </div>
        </div>
      </div>

      {/* LOG TABLE */}
      <section className={styles.card}>
        <div className={styles.cardHeader}>
          <div>
            <h2>Activity History</h2>
            <span className={styles.subtle}>
              {total === 0
                ? 'No entries'
                : `Showing ${firstItem}-${lastItem} of ${total}`}
            </span>
          </div>

          <button
            type="button"
            className={styles.refreshButton}
            onClick={loadLogs}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {/* FILTERS */}
        <div className={styles.filters}>
          <div className={styles.searchBox}>
            <Search size={17} />
            <input
              type="text"
              placeholder="Search by user, module or record..."
              value={search}
              onChange={applyFilter(setSearch)}
            />
          </div>

          <select value={action} onChange={applyFilter(setAction)}>
            <option value="">All actions</option>
            {ACTIONS.map((item) => (
              <option key={item} value={item}>
                {item.charAt(0) + item.slice(1).toLowerCase()}
              </option>
            ))}
          </select>

          <label className={styles.dateField}>
            <span>From</span>
            <input
              type="date"
              value={fromDate}
              onChange={applyFilter(setFromDate)}
            />
          </label>

          <label className={styles.dateField}>
            <span>To</span>
            <input
              type="date"
              value={toDate}
              onChange={applyFilter(setToDate)}
            />
          </label>

          {hasFilters && (
            <button
              type="button"
              className={styles.clearButton}
              onClick={resetFilters}
            >
              <X size={15} />
              Clear filters
            </button>
          )}
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>When</th>
                <th>User</th>
                <th>Action</th>
                <th>Module</th>
                <th>Record</th>
                <th>Details</th>
                <th />
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className={styles.stateCell}>
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.stateCell}>
                    {hasFilters
                      ? 'No logs match these filters. Try clearing them.'
                      : 'No audit logs recorded yet.'}
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id}>
                    <td className={styles.nowrap}>{formatDate(log.date)}</td>

                    <td>
                      <div className={styles.primaryText}>
                        {displayValue(log.user)}
                      </div>
                    </td>

                    <td>
                      <span className={`${styles.badge} ${actionClass(log.action)}`}>
                        {log.action || '-'}
                      </span>
                    </td>

                    <td>{displayValue(log.module)}</td>

                    <td>
                      <div className={styles.primaryText}>
                        {log.recordName || (log.recordId ? `#${log.recordId}` : '-')}
                      </div>
                      {log.recordName && log.recordId && (
                        <small>ID: {log.recordId}</small>
                      )}
                    </td>

                    <td className={styles.detailsCell}>
                      {displayValue(log.details)}
                    </td>

                    <td>
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => openDetail(log)}
                        title="View details"
                      >
                        <Eye size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION */}
        <div className={styles.pagination}>
          <span className={styles.subtle}>
            Page {page} of {totalPages}
          </span>

          <div className={styles.pageButtons}>
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || loading}
            >
              <ChevronLeft size={16} />
              Previous
            </button>

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages || loading}
            >
              Next
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* DETAIL DRAWER */}
      {selected && (
        <div className={styles.overlay} onClick={() => setSelected(null)}>
          <div
            className={styles.drawer}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.drawerHeader}>
              <div>
                <span className={styles.pageLabel}>LOG #{selected.id}</span>
                <h2>
                  <span className={`${styles.badge} ${actionClass(selected.action)}`}>
                    {selected.action || 'ACTION'}
                  </span>{' '}
                  {displayValue(selected.module)}
                </h2>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setSelected(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.drawerBody}>
              {detailLoading && (
                <div className={styles.subtle}>Loading details...</div>
              )}

              <dl className={styles.metaList}>
                <div>
                  <dt>Performed by</dt>
                  <dd>{displayValue(selected.user)}</dd>
                </div>
                <div>
                  <dt>Date and time</dt>
                  <dd>{formatDate(selected.date)}</dd>
                </div>
                <div>
                  <dt>Record</dt>
                  <dd>
                    {selected.recordName || '-'}
                    {selected.recordId ? ` (ID: ${selected.recordId})` : ''}
                  </dd>
                </div>
                {selected.ip && (
                  <div>
                    <dt>IP address</dt>
                    <dd>{selected.ip}</dd>
                  </div>
                )}
              </dl>

              {selected.details && (
                <div className={styles.detailText}>
                  {displayValue(selected.details)}
                </div>
              )}

              {comparisonRows.length > 0 && (
                <div className={styles.compareWrap}>
                  <h3>What changed</h3>

                  <table className={styles.compareTable}>
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>Before</th>
                        <th>After</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparisonRows.map((row) => (
                        <tr
                          key={row.key}
                          className={row.changed ? styles.changedRow : ''}
                        >
                          <td>{row.key}</td>
                          <td>{displayValue(row.before)}</td>
                          <td>{displayValue(row.after)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {rawOnly && (
                <div className={styles.compareWrap}>
                  <h3>Recorded values</h3>

                  {rawOnly.oldData !== null && (
                    <>
                      <small>Before</small>
                      <pre>{displayValue(rawOnly.oldData)}</pre>
                    </>
                  )}

                  {rawOnly.newData !== null && (
                    <>
                      <small>After</small>
                      <pre>{displayValue(rawOnly.newData)}</pre>
                    </>
                  )}
                </div>
              )}

              {comparisonRows.length === 0 && !rawOnly && !selected.details && (
                <div className={styles.subtle}>
                  No extra details were recorded for this entry.
                </div>
              )}
            </div>

            <div className={styles.drawerFooter}>
              <button
                type="button"
                className={styles.cancelButton}
                onClick={() => setSelected(null)}
              >
                Close
              </button>

              {canRestore && selected.action === 'DELETE' && (
                <button
                  type="button"
                  className={styles.restoreButton}
                  onClick={() => handleRestore(selected)}
                  disabled={restoring}
                >
                  <Undo2 size={16} />
                  {restoring ? 'Restoring...' : 'Restore record'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AuditLog