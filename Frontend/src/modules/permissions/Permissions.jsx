
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  getEmployeesForPermissions,
  getEmployeePermissions,
  saveEmployeePermissions
} from './permissionsService'

import {
  Search,
  Users,
  ShieldCheck,
  Layers,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  CheckCheck,
  RotateCcw,
  Save,
  AlertCircle,
  Info,
  LockKeyhole
} from 'lucide-react'

import './Permissions.css'

// Permission dependency configuration.
const PERMISSION_DEPENDENCIES = {
  'labour_bill.view': [
    'site.view',
    'work_type.view'
  ],

  'labour_bill.create': [
    'site.view',
    'work_type.view',
    'work_type.create'
  ],

  'work_type.create': [
    'work_type.view'
  ],

  // Expense dependencies
  'expense.view': [
    'site.view',
    'expense_category.view',
    'labour.view',
    'employee.view'
  ],

  'expense.create': [
    'site.view',
    'expense_category.view',
    'labour.view',
    'employee.view'
  ],

  'expense.update': [
    'site.view',
    'expense_category.view',
    'labour.view',
    'employee.view'
  ],

  'expense_category.create': [
    'expense_category.view'
  ],

  'expense_category.delete': [
    'expense_category.view'
  ],

  // Supplier dependencies
  'supplier.create': [
    'supplier.view'
  ],

  'supplier.update': [
    'supplier.view'
  ],

  'supplier.delete': [
    'supplier.view'
  ],

  // Supplier Payment dependencies
  'supplier_payment.view': [
    'supplier.view',
    'firm.view'
  ],

  'supplier_payment.create': [
    'supplier_payment.view'
  ],

  'supplier_payment.update': [
    'supplier_payment.view'
  ],

  'supplier_payment.delete': [
    'supplier_payment.view'
  ],
    // Petty Cash dependencies
    'petty_cash.view': [
      'expense.view',
      'payment_credit.view'
    ],
  
    'petty_cash.create': [
      'petty_cash.view'
    ],
  
    'petty_cash.update': [
      'petty_cash.view'
    ],
  
    'petty_cash.delete': [
      'petty_cash.view'
    ]
}

const getPermissionKey = (permission) =>
  String(permission?.permissionKey || '').trim().toLowerCase()

const getPermissionId = (permission) =>
  Number(permission?.permissionId)

const getPermissionLabel = (permission) =>
  permission?.permissionName ||
  permission?.permissionKey ||
  'Permission'

const isRoleModule = (module) =>
  String(module?.moduleName || module?.module || '')
    .trim()
    .toLowerCase() === 'role'

function Permissions() {
  const [employees, setEmployees] = useState([])
  const [selectedUser, setSelectedUser] = useState('')
  const [modules, setModules] = useState([])
  const [hiddenRolePermissionIds, setHiddenRolePermissionIds] = useState([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [employeeSearch, setEmployeeSearch] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [dependencyMessage, setDependencyMessage] = useState('')
  const [expandedModules, setExpandedModules] = useState({})

  const notificationRef = useRef(null)

  useEffect(() => {
    loadEmployees()
  }, [])

  const scrollToNotification = () => {
    setTimeout(() => {
      notificationRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
    }, 100)
  }

  const loadEmployees = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getEmployeesForPermissions()

      setEmployees(
        Array.isArray(data) ? data : data?.data || []
      )
    } catch {
      setError('Failed to load employees. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const loadPermissions = async (userId) => {
    try {
      setLoading(true)
      setError('')
      setSuccess('')
      setDependencyMessage('')

      const data = await getEmployeePermissions(userId)
      const allModules = data.modules || []

      // Hide Role module while preserving its existing permissions.
      const roleModules = allModules.filter(isRoleModule)

      const visibleModules = allModules.filter(
        (module) => !isRoleModule(module)
      )

      setHiddenRolePermissionIds(
        roleModules.flatMap((module) =>
          (module.permissions || [])
            .filter((permission) => permission.isAllowed)
            .map((permission) => getPermissionId(permission))
        )
      )

      setModules(visibleModules)

      setExpandedModules(
        Object.fromEntries(
          visibleModules.map((module, index) => [
            module.moduleId || module.moduleName || index,
            true
          ])
        )
      )
    } catch {
      setModules([])
      setHiddenRolePermissionIds([])
      setError('Failed to load permissions. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleEmployeeChange = (userId) => {
    setSelectedUser(String(userId))
    setModules([])
    setHiddenRolePermissionIds([])
    setError('')
    setSuccess('')
    setDependencyMessage('')
    setEmployeeSearch('')

    if (userId) {
      loadPermissions(userId)
    }
  }

  // Build permission map from visible modules.
  const permissionMap = useMemo(() => {
    const map = new Map()

    modules.forEach((module) => {
      ;(module.permissions || []).forEach((permission) => {
        map.set(getPermissionKey(permission), permission)
      })
    })

    return map
  }, [modules])

  const getSelectedIds = () => {
    return new Set(
      modules.flatMap((module) =>
        (module.permissions || [])
          .filter((permission) => permission.isAllowed)
          .map((permission) => getPermissionId(permission))
      )
    )
  }

  const getPermissionByKey = (key) => {
    return permissionMap.get(String(key).toLowerCase())
  }

  // Automatically include dependencies recursively.
  const addPermissionWithDependencies = (
    permission,
    selectedIds,
    visited = new Set()
  ) => {
    if (!permission) return

    const key = getPermissionKey(permission)

    if (visited.has(key)) return
    visited.add(key)

    const permissionId = getPermissionId(permission)

    if (Number.isFinite(permissionId)) {
      selectedIds.add(permissionId)
    }

    const dependencies = PERMISSION_DEPENDENCIES[key] || []

    dependencies.forEach((dependencyKey) => {
      const dependency = getPermissionByKey(dependencyKey)

      if (dependency) {
        addPermissionWithDependencies(
          dependency,
          selectedIds,
          visited
        )
      }
    })
  }

  // Remove a permission and all permissions that depend on it.
  // Keep shared dependencies if another selected permission still needs them.
  const removePermissionWithDependents = (
    permission,
    selectedIds,
    removedKeys = new Set()
  ) => {
    if (!permission) return

    const key = getPermissionKey(permission)

    if (removedKeys.has(key)) return
    removedKeys.add(key)

    selectedIds.delete(getPermissionId(permission))

    modules.forEach((module) => {
      ;(module.permissions || []).forEach((otherPermission) => {
        const otherKey = getPermissionKey(otherPermission)
        const dependencies = PERMISSION_DEPENDENCIES[otherKey] || []

        if (
          selectedIds.has(getPermissionId(otherPermission)) &&
          dependencies.includes(key)
        ) {
          removePermissionWithDependents(
            otherPermission,
            selectedIds,
            removedKeys
          )
        }
      })
    })
  }

  const updatePermissionsFromIds = (selectedIds) => {
    setModules((previous) =>
      previous.map((module) => ({
        ...module,
        permissions: (module.permissions || []).map((permission) => ({
          ...permission,
          isAllowed: selectedIds.has(getPermissionId(permission))
        }))
      }))
    )
  }

  const handlePermissionChange = (permission, checked) => {
    const selectedIds = getSelectedIds()
    const key = getPermissionKey(permission)

    setSuccess('')
    setError('')

    if (checked) {
      const requiredKeys = PERMISSION_DEPENDENCIES[key] || []

      const missingDependencies = requiredKeys.filter((dependencyKey) => {
        const dependency = getPermissionByKey(dependencyKey)

        return (
          dependency &&
          !selectedIds.has(getPermissionId(dependency))
        )
      })

      addPermissionWithDependencies(permission, selectedIds)

      if (missingDependencies.length > 0) {
        const names = missingDependencies
          .map((dependencyKey) => {
            const dependency = getPermissionByKey(dependencyKey)
            return dependency
              ? getPermissionLabel(dependency)
              : dependencyKey
          })
          .join(', ')

        setDependencyMessage(
          `Required permissions for ${getPermissionLabel(permission)} have been automatically enabled: ${names}.`
        )
      } else {
        setDependencyMessage('')
      }
    } else {
      const removedKeys = new Set()

      removePermissionWithDependents(
        permission,
        selectedIds,
        removedKeys
      )

      const removedDependents = [...removedKeys].filter(
        (removedKey) => removedKey !== key
      )

      if (removedDependents.length > 0) {
        setDependencyMessage(
          `${removedDependents.length} dependent permission(s) were also removed.`
        )
      } else {
        setDependencyMessage('')
      }
    }

    updatePermissionsFromIds(selectedIds)
  }

  // Grant all visible permissions.
  const handleGrantAll = () => {
    const selectedIds = new Set()

    modules.forEach((module) => {
      ;(module.permissions || []).forEach((permission) => {
        selectedIds.add(getPermissionId(permission))
      })
    })

    updatePermissionsFromIds(selectedIds)

    setDependencyMessage(
      'All available permissions have been selected.'
    )

    setSuccess('')
    setError('')
  }

  // Clear all visible permissions.
  const handleClearAll = () => {
    updatePermissionsFromIds(new Set())

    setDependencyMessage(
      'All visible permissions have been cleared.'
    )

    setSuccess('')
    setError('')
  }

  // Select or clear permissions in one module.
  const handleModuleSelectAll = (module, checked) => {
    const selectedIds = getSelectedIds()

    if (checked) {
      ;(module.permissions || []).forEach((permission) => {
        addPermissionWithDependencies(permission, selectedIds)
      })

      setDependencyMessage(
        `All permissions in the ${module.moduleName || module.module} module have been enabled, including available dependencies.`
      )
    } else {
      const removedKeys = new Set()

      ;(module.permissions || []).forEach((permission) => {
        removePermissionWithDependents(
          permission,
          selectedIds,
          removedKeys
        )
      })

      setDependencyMessage(
        `Permissions in the ${module.moduleName || module.module} module have been cleared.`
      )
    }

    updatePermissionsFromIds(selectedIds)
    setSuccess('')
    setError('')
  }

  const toggleModule = (moduleKey) => {
    setExpandedModules((previous) => ({
      ...previous,
      [moduleKey]: !previous[moduleKey]
    }))
  }

  const handleSave = async () => {
    if (!selectedUser || saving) return

    try {
      setSaving(true)
      setError('')
      setSuccess('')

      // Preserve previously allowed Role permissions.
      const visiblePermissionIds = modules.flatMap((module) =>
        (module.permissions || [])
          .filter((permission) => permission.isAllowed)
          .map((permission) => getPermissionId(permission))
      )

      const permissionIds = [
        ...new Set([
          ...hiddenRolePermissionIds,
          ...visiblePermissionIds
        ])
      ]

      await saveEmployeePermissions(selectedUser, permissionIds)

      setSuccess(
        `Permissions saved successfully! ${permissionIds.length} permissions assigned.`
      )

      setDependencyMessage('')
      scrollToNotification()
    } catch {
      setError('Failed to save permissions. Please try again.')
      scrollToNotification()
    } finally {
      setSaving(false)
    }
  }

  const filteredEmployees = employees.filter((employee) => {
    const value =
      `${employee.fullName || ''} ${employee.loginId || ''}`
        .toLowerCase()

    return value.includes(employeeSearch.toLowerCase())
  })

  const allowedCount = modules.reduce(
    (total, module) =>
      total +
      (module.permissions || []).filter(
        (permission) => permission.isAllowed
      ).length,
    0
  )

  const totalPermissions = modules.reduce(
    (total, module) =>
      total + (module.permissions || []).length,
    0
  )

  const selectedModuleCount = modules.filter((module) =>
    (module.permissions || []).some(
      (permission) => permission.isAllowed
    )
  ).length

  const allSelected =
    totalPermissions > 0 && allowedCount === totalPermissions

  return (
    <div className="permissions-page">
      <div className="permissions-header">
        <div>
          <span className="page-label">ACCESS CONTROL</span>
          <h1>Permission Management</h1>
          <p>Manage employee access and module permissions from one place.</p>
        </div>

        <div className="permissions-header-icon">
          <ShieldCheck size={27} />
        </div>
      </div>

      <div
        ref={notificationRef}
        className="permission-notification-area"
      >
        {error && (
          <div className="permission-alert error">
            <AlertCircle size={19} />
            <div>
              <strong>Error</strong>
              <p>{error}</p>
            </div>
          </div>
        )}

        {success && (
          <div className="permission-alert success">
            <Check size={19} />
            <div>
              <strong>Success</strong>
              <p>{success}</p>
            </div>
          </div>
        )}

        {dependencyMessage && (
          <div className="permission-alert info">
            <Info size={19} />
            <div>
              <strong>Permission dependency update</strong>
              <p>{dependencyMessage}</p>
            </div>

            <button
              type="button"
              className="alert-close"
              onClick={() => setDependencyMessage('')}
              aria-label="Dismiss"
            >
              <X size={17} />
            </button>
          </div>
        )}
      </div>

      {/* Employee selection */}
      <section className="permission-panel employee-selector">
        <div className="section-heading">
          <div className="section-icon">
            <Users size={20} />
          </div>

          <div>
            <h2>Select Employee</h2>
            <p>Choose an employee to manage their access.</p>
          </div>
        </div>

        <div className="employee-search-wrap">
          <Search size={18} />

          <input
            type="text"
            placeholder="Search employee by name or login ID..."
            value={employeeSearch}
            onChange={(e) => setEmployeeSearch(e.target.value)}
          />

          {employeeSearch && (
            <button
              type="button"
              onClick={() => setEmployeeSearch('')}
              aria-label="Clear search"
            >
              <X size={17} />
            </button>
          )}
        </div>

        <div className="employee-select-wrap">
          <select
            value={selectedUser}
            onChange={(e) => handleEmployeeChange(e.target.value)}
          >
            <option value="">Select an employee</option>

            {filteredEmployees.map((employee) => (
              <option
                key={employee.userId}
                value={employee.userId}
              >
                {employee.fullName} ({employee.loginId})
              </option>
            ))}
          </select>

          <ChevronDown size={18} />
        </div>

        {selectedUser && (
          <div className="selected-employee-note">
            <CheckCircleIcon />
            Employee selected. You can now manage their permissions.
          </div>
        )}
      </section>

      {loading && (
        <div className="permission-loading">
          <span className="permission-spinner" />
          Loading permissions...
        </div>
      )}

      {selectedUser && !loading && (
        <>
          {/* Summary */}
          <div className="permission-summary">
            <div className="summary-card">
              <div className="summary-icon allowed">
                <ShieldCheck size={21} />
              </div>

              <div>
                <span>Allowed Permissions</span>
                <strong>{allowedCount}</strong>
              </div>
            </div>

            <div className="summary-card">
              <div className="summary-icon total">
                <Layers size={21} />
              </div>

              <div>
                <span>Total Permissions</span>
                <strong>{totalPermissions}</strong>
              </div>
            </div>

            <div className="summary-card">
              <div className="summary-icon modules">
                <LockKeyhole size={21} />
              </div>

              <div>
                <span>Active Modules</span>
                <strong>{selectedModuleCount}</strong>
              </div>
            </div>
          </div>

          {/* Global actions */}
          <section className="permission-actions-panel">
            <div>
              <h2>Quick Permission Actions</h2>
              <p>Grant access to all modules or manage them individually.</p>
            </div>

            <div className="permission-global-actions">
              <button
                type="button"
                className="grant-all-btn"
                onClick={handleGrantAll}
                disabled={allSelected || totalPermissions === 0}
              >
                <CheckCheck size={17} />
                Grant All
              </button>

              <button
                type="button"
                className="clear-all-btn"
                onClick={handleClearAll}
                disabled={allowedCount === 0}
              >
                <RotateCcw size={17} />
                Clear All
              </button>
            </div>

            <div className="permission-progress">
              <div className="permission-progress-label">
                <span>Permission coverage</span>

                <strong>
                  {totalPermissions
                    ? Math.round((allowedCount / totalPermissions) * 100)
                    : 0}%
                </strong>
              </div>

              <div className="permission-progress-track">
                <div
                  className="permission-progress-fill"
                  style={{
                    width: `${
                      totalPermissions
                        ? (allowedCount / totalPermissions) * 100
                        : 0
                    }%`
                  }}
                />
              </div>
            </div>
          </section>

          {/* Visible modules */}
          <div className="permission-modules-heading">
            <div>
              <h2>Module Permissions</h2>
              <p>Select complete modules or individual permissions.</p>
            </div>

            <span>{modules.length} Modules</span>
          </div>

          <div className="permission-modules">
            {modules.map((module, moduleIndex) => {
              const modulePermissions = module.permissions || []

              const moduleAllowed = modulePermissions.filter(
                (permission) => permission.isAllowed
              ).length

              const moduleAllSelected =
                modulePermissions.length > 0 &&
                moduleAllowed === modulePermissions.length

              const moduleKey =
                module.moduleId ||
                module.moduleName ||
                moduleIndex

              const isExpanded = expandedModules[moduleKey] !== false

              return (
                <section
                  className="permission-module"
                  key={moduleKey}
                >
                  <div className="permission-module-header">
                    <button
                      type="button"
                      className="module-title-button"
                      onClick={() => toggleModule(moduleKey)}
                    >
                      <span className="module-icon">
                        <Layers size={19} />
                      </span>

                      <span className="module-title-content">
                        <strong>
                          {module.moduleName || module.module || 'Module'}
                        </strong>

                        <small>
                          {moduleAllowed} of {modulePermissions.length} permissions enabled
                        </small>
                      </span>

                      {isExpanded ? (
                        <ChevronUp size={19} />
                      ) : (
                        <ChevronDown size={19} />
                      )}
                    </button>

                    <div className="module-actions">
                      <button
                        type="button"
                        className="module-select-btn"
                        onClick={() =>
                          handleModuleSelectAll(module, !moduleAllSelected)
                        }
                      >
                        {moduleAllSelected ? (
                          <>
                            <X size={15} />
                            Clear
                          </>
                        ) : (
                          <>
                            <CheckCheck size={15} />
                            Select All
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="permission-list">
                      {modulePermissions.map((permission) => {
                        const permissionKey = getPermissionKey(permission)

                        const dependencies =
                          PERMISSION_DEPENDENCIES[permissionKey] || []

                        return (
                          <label
                            className={`permission-item ${
                              permission.isAllowed ? 'is-allowed' : ''
                            }`}
                            key={permission.permissionId}
                          >
                            <span className="permission-item-info">
                              <strong>
                                {getPermissionLabel(permission)}
                              </strong>

                              <small>{permissionKey}</small>

                              {dependencies.length > 0 && (
                                <span className="dependency-hint">
                                  <Info size={13} />
                                  Requires: {dependencies.join(', ')}
                                </span>
                              )}
                            </span>

                            <span className="permission-checkbox">
                              <input
                                type="checkbox"
                                checked={Boolean(permission.isAllowed)}
                                onChange={(e) =>
                                  handlePermissionChange(
                                    permission,
                                    e.target.checked
                                  )
                                }
                              />

                              <span className="custom-check">
                                <Check size={14} />
                              </span>
                            </span>
                          </label>
                        )
                      })}
                    </div>
                  )}
                </section>
              )
            })}
          </div>

          {/* Save */}
          <div className="permission-save-panel">
            <div>
              <strong>{allowedCount} permissions selected</strong>
              <p>Review your changes before saving.</p>
            </div>

            <button
              type="button"
              className="permission-save-btn"
              onClick={handleSave}
              disabled={saving}
            >
              <Save size={18} />
              {saving ? 'Saving...' : 'Save Permissions'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function CheckCircleIcon() {
  return <Check size={16} />
}

export default Permissions
