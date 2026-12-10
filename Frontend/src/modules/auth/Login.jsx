
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Building2,
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
  ArrowRight,
} from 'lucide-react'

import api from '../../services/api'
import styles from './Login.module.css'

function Login() {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [mustChangePassword, setMustChangePassword] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const navigate = useNavigate()

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await api.post('/auth/login', {
        loginId: loginId.trim(),
        password,
      })

      const data = response.data

      sessionStorage.setItem('authToken', data.token)
      sessionStorage.setItem('authUser', JSON.stringify(data))

      if (data.mustChangePassword) {
        setMustChangePassword(true)
        return
      }

      navigate('/')
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Login failed. Please check your Login ID and password.'
      )
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.')
      return
    }

    setLoading(true)

    try {
      const token = sessionStorage.getItem('authToken')

      const response = await api.post(
        '/auth/change-password',
        {
          oldPassword: password,
          newPassword,
          confirmPassword,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      )

      const data = response.data

      if (data.token) {
        sessionStorage.setItem('authToken', data.token)
      }

      const savedUser = JSON.parse(
        sessionStorage.getItem('authUser') || '{}'
      )

      savedUser.mustChangePassword = false

      sessionStorage.setItem('authUser', JSON.stringify(savedUser))

      setSuccess('Password changed successfully.')

      navigate('/')
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Unable to change password. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.loginPage}>
      <section className={styles.visualPanel}>
        <div className={styles.brand}>
          <div className={styles.brandIcon}>
            <Building2 size={25} />
          </div>
          <span>PROJECT ADVERTEX</span>
        </div>

        <div className={styles.visualContent}>
          <span className={styles.eyebrow}>
            CONSTRUCTION MANAGEMENT SYSTEM
          </span>

          <h1>
            Build smarter.
            <br />
            Manage better.
            <br />
            <span>Grow stronger.</span>
          </h1>

          <p>
            One powerful workspace to manage your projects,
            workforce and construction operations.
          </p>
        </div>

        <div className={styles.visualFooter}>
          <span>SMARTER CONSTRUCTION MANAGEMENT</span>
          <span>EST. 2026</span>
        </div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.loginCard}>
          <div className={styles.mobileBrand}>
            <Building2 size={24} />
            <span>PROJECT ADVERTEX</span>
          </div>

          <div className={styles.formHeading}>
            <span className={styles.welcomeLabel}>
              {mustChangePassword ? 'SECURITY UPDATE' : 'WELCOME BACK'}
            </span>

            <h2>
              {mustChangePassword
                ? 'Change your password'
                : 'Sign in to your account'}
            </h2>

            <p>
              {mustChangePassword
                ? 'You must create a new password before accessing your workspace.'
                : 'Enter your credentials to access your workspace.'}
            </p>
          </div>

          {!mustChangePassword ? (
            <form onSubmit={handleSubmit}>
              <div className={styles.fieldGroup}>
                <label htmlFor="loginId">Login ID</label>

                <div className={styles.inputWrapper}>
                  <UserRound size={18} />
                  <input
                    id="loginId"
                    type="text"
                    placeholder="Enter your login ID"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="password">Password</label>

                <div className={styles.inputWrapper}>
                  <LockKeyhole size={18} />

                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />

                  <button
                    type="button"
                    className={styles.passwordToggle}
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <p role="alert" style={{ color: '#d14343', fontSize: '13px' }}>
                  {error}
                </p>
              )}

              <button
                type="submit"
                className={styles.signInButton}
                disabled={loading}
              >
                {loading ? 'Signing In...' : 'Sign In'}
                {!loading && <ArrowRight size={18} />}
              </button>
            </form>
          ) : (
            <form onSubmit={handlePasswordChange}>
              <div className={styles.fieldGroup}>
                <label htmlFor="newPassword">New Password</label>

                <div className={styles.inputWrapper}>
                  <LockKeyhole size={18} />

                  <input
                    id="newPassword"
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="Enter new password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />

                  <button
                    type="button"
                    className={styles.passwordToggle}
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    aria-label="Toggle new password visibility"
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className={styles.fieldGroup}>
                <label htmlFor="confirmPassword">Confirm New Password</label>

                <div className={styles.inputWrapper}>
                  <LockKeyhole size={18} />

                  <input
                    id="confirmPassword"
                    type="password"
                    placeholder="Confirm new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              {error && (
                <p role="alert" style={{ color: '#d14343', fontSize: '13px' }}>
                  {error}
                </p>
              )}

              {success && (
                <p style={{ color: '#16834a', fontSize: '13px' }}>
                  {success}
                </p>
              )}

              <button
                type="submit"
                className={styles.signInButton}
                disabled={loading}
              >
                {loading ? 'Updating Password...' : 'Update Password'}
                {!loading && <ArrowRight size={18} />}
              </button>
            </form>
          )}

          <div className={styles.securityNote}>
            <LockKeyhole size={15} />
            <span>Your account is protected with secure authentication.</span>
          </div>
        </div>

        <div className={styles.copyright}>
          © 2026 Project Advertex. All rights reserved.
        </div>
      </section>
    </div>
  )
}

export default Login
