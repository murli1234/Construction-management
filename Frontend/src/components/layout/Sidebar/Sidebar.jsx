
import { useState, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import {
  LayoutDashboard,
  FolderKanban,
  MapPin,
  Users,
  Wallet,
  Building2,
  Settings,
  HardHat,
  ShieldCheck,
  History,
  KeyRound,
  ChevronDown,
  ClipboardList,
  FileText,
  CreditCard
} from 'lucide-react'

import styles from './Sidebar.module.css'

const menuItems = [
  { name: 'Dashboard', icon: LayoutDashboard, path: '/' },
  { name: 'Projects', icon: FolderKanban, path: '/projects' },
  { name: 'Sites', icon: MapPin, path: '/sites' },
  { name: 'Employees', icon: Users, path: '/employees' },
  { name: 'Expenses', icon: Wallet, path: '/expenses' },
  { name: 'Firms', icon: Building2, path: '/firms' },
  { name: 'Supplier Payments', icon: CreditCard, path: '/supplier-payments' },
  { name: 'Petty Cash', icon: Wallet, path: '/petty-cash' },
  { name: 'Payment Credits', icon: CreditCard, path: '/payment-credits' }
]

function Sidebar() {
  const location = useLocation()

  const isLabourRoute =
    location.pathname.startsWith('/labours') ||
    location.pathname.startsWith('/labour-billing') ||
    location.pathname.startsWith('/labour-amounts')

  const [isLabourOpen, setIsLabourOpen] = useState(isLabourRoute)

  const [isAdminOpen, setIsAdminOpen] = useState(
    location.pathname.startsWith('/permissions') ||
      location.pathname.startsWith('/audit-log')
  )

  useEffect(() => {
    if (isLabourRoute) {
      setIsLabourOpen(true)
    }
  }, [location.pathname])

  let user = {}

  try {
    user = JSON.parse(
      sessionStorage.getItem('authUser') || '{}'
    )
  } catch {
    user = {}
  }

  // Normalize permissions
  const permissions = Array.isArray(user.permissions)
    ? user.permissions.map(permission =>
        String(permission).trim().toLowerCase()
      )
    : []

  // Admin visibility check
  const adminPermissionKeys = [
    'user.view',
    'user.create',
    'user.update',
    'user.delete',
    'audit.view'
  ]

  const isAdmin = adminPermissionKeys.some(permission =>
    permissions.includes(permission)
  )

  return (
    <aside className={styles.sidebar}>

      {/* Brand */}
      <div className={styles.brand}>
        <div className={styles.logo}>
          <HardHat size={23} />
        </div>

        <div>
          <h2>Construction</h2>
          <span>MANAGEMENT</span>
        </div>
      </div>

      {/* Main Menu */}
      <div className={styles.menuSection}>
        <p className={styles.menuLabel}>
          MAIN MENU
        </p>

        <nav className={styles.navigation}>
          {menuItems.map(item => {
            const Icon = item.icon

            return (
              <NavLink
                key={item.name}
                to={item.path}
                end={item.path === '/'}
                className={({ isActive }) =>
                  `${styles.menuItem} ${
                    isActive ? styles.active : ''
                  }`
                }
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.name}</span>
              </NavLink>
            )
          })}

          {/* Labour Details */}
          <button
            type="button"
            onClick={() =>
              setIsLabourOpen(previous => !previous)
            }
            aria-expanded={isLabourOpen}
            className={`${styles.menuItem} ${
              isLabourRoute ? styles.active : ''
            }`}
            style={{
              width: '100%',
              border: 'none',
              background: 'transparent',
              textAlign: 'left',
              cursor: 'pointer'
            }}
          >
            <HardHat size={19} strokeWidth={1.8} />

            <span>Labour Details</span>

            <ChevronDown
              size={16}
              style={{
                marginLeft: 'auto',
                transition: 'transform 0.2s ease',
                transform: isLabourOpen
                  ? 'rotate(180deg)'
                  : 'rotate(0deg)'
              }}
            />
          </button>

          {isLabourOpen && (
            <nav
              className={styles.navigation}
              style={{
                marginTop: '5px',
                paddingLeft: '12px'
              }}
            >
              {/* Labour Registration */}
              <NavLink
                to="/labours"
                className={({ isActive }) =>
                  `${styles.menuItem} ${
                    isActive ? styles.active : ''
                  }`
                }
              >
                <Users size={18} />
                <span>Labour Registration</span>
              </NavLink>

              {/* Labour Billing */}
              <NavLink
                to="/labour-billing"
                className={({ isActive }) =>
                  `${styles.menuItem} ${
                    isActive ? styles.active : ''
                  }`
                }
              >
                <FileText size={18} />
                <span>Labour Billing</span>
              </NavLink>

              {/* Labour Amounts */}
              <NavLink
                to="/labour-amounts"
                className={({ isActive }) =>
                  `${styles.menuItem} ${
                    isActive ? styles.active : ''
                  }`
                }
              >
                <ClipboardList size={18} />
                <span>Labour Amounts</span>
              </NavLink>
            </nav>
          )}
        </nav>
      </div>

      {/* Administration */}
      {isAdmin && (
        <div className={styles.menuSection}>
          <button
            type="button"
            onClick={() =>
              setIsAdminOpen(previous => !previous)
            }
            aria-expanded={isAdminOpen}
            className={styles.menuItem}
            style={{
              width: '100%',
              border: 'none',
              background: 'transparent',
              textAlign: 'left',
              cursor: 'pointer'
            }}
          >
            <ShieldCheck size={19} strokeWidth={1.8} />

            <span>ADMINISTRATION</span>

            <ChevronDown
              size={16}
              style={{
                marginLeft: 'auto',
                transition: 'transform 0.2s ease',
                transform: isAdminOpen
                  ? 'rotate(180deg)'
                  : 'rotate(0deg)'
              }}
            />
          </button>

          {isAdminOpen && (
            <nav
              className={styles.navigation}
              style={{
                marginTop: '5px',
                paddingLeft: '12px'
              }}
            >
              {/* Permission Management */}
              <NavLink
                to="/permissions"
                className={({ isActive }) =>
                  `${styles.menuItem} ${
                    isActive ? styles.active : ''
                  }`
                }
              >
                <ShieldCheck size={18} />
                <span>Permissions</span>
              </NavLink>

              {/* Audit Log */}
              {permissions.includes('audit.view') && (
                <NavLink
                  to="/audit-log"
                  className={({ isActive }) =>
                    `${styles.menuItem} ${
                      isActive ? styles.active : ''
                    }`
                  }
                >
                  <History size={18} />
                  <span>Audit Log</span>
                </NavLink>
              )}

              {/* Change Password */}
              <button
                type="button"
                className={styles.menuItem}
                disabled
                title="Coming Soon"
                style={{
                  opacity: 0.5,
                  cursor: 'not-allowed',
                  width: '100%',
                  border: 'none',
                  background: 'transparent',
                  textAlign: 'left'
                }}
              >
                <KeyRound size={18} />
                <span>Change Password</span>
              </button>
            </nav>
          )}
        </div>
      )}

      {/* Bottom Settings */}
      <div className={styles.sidebarBottom}>
        <button className={styles.menuItem}>
          <Settings size={19} />
          <span>Settings</span>
        </button>
      </div>

    </aside>
  )
}

export default Sidebar
