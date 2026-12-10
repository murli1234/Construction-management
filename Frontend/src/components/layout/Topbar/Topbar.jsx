
import {
    Menu,
    Search,
    Bell,
    ChevronDown,
  } from 'lucide-react'
  
  import styles from './Topbar.module.css'
  
  function Topbar() {
    let user = {}
  
    try {
      user = JSON.parse(sessionStorage.getItem('authUser') || '{}')
    } catch {
      user = {}
    }
  
    const fullName = user.fullName || 'User'
    const roleName = user.roleName || 'Employee'
    const avatarLetter = fullName.charAt(0).toUpperCase()
  
    return (
      <header className={styles.topbar}>
        <button
          className={styles.menuButton}
          aria-label="Toggle sidebar"
        >
          <Menu size={21} />
        </button>
  
        <div className={styles.searchBox}>
          <Search size={18} />
  
          <input
            type="text"
            placeholder="Search projects, sites, employees..."
          />
  
          <span className={styles.shortcut}>Ctrl K</span>
        </div>
  
        <div className={styles.actions}>
          <button
            className={styles.notificationButton}
            aria-label="Notifications"
          >
            <Bell size={20} />
            <span className={styles.notificationDot}></span>
          </button>
  
          <button className={styles.profile}>
            <div className={styles.avatar}>
              {avatarLetter}
            </div>
  
            <div className={styles.profileInfo}>
              <strong>{fullName}</strong>
              <span>{roleName}</span>
            </div>
  
            <ChevronDown size={16} />
          </button>
        </div>
      </header>
    )
  }
  
  export default Topbar
  