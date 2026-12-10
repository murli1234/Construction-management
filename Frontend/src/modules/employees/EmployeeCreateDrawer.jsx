
import { useState } from 'react'
import {
  createEmployee,
  createEmployeeLogin,
  uploadEmployeeFiles,
} from './employeeService'
import styles from './EmployeeCreateDrawer.module.css'

function EmployeeCreateDrawer({ isOpen, onClose, onCreated }) {
  const initialForm = {
    fullName: '',
    joiningDate: '',
    contactNo: '',
    address: '',
    bankAccountNo: '',
    ifscCode: '',
    password: '',
    confirmPassword: '',
  }

  const [formData, setFormData] = useState(initialForm)
  const [photoFile, setPhotoFile] = useState(null)
  const [passbookFile, setPassbookFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const handleChange = (e) => {
    const { name, value } = e.target

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const resetForm = () => {
    setFormData(initialForm)
    setPhotoFile(null)
    setPassbookFile(null)
    setError('')
    setShowPassword(false)
  }

  // Profile photo validation
  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0]
    setError('')

    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      e.target.value = ''
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Photo size must not exceed 10 MB.')
      e.target.value = ''
      return
    }

    setPhotoFile(file)
  }

  // Passbook PDF validation
  const handlePassbookChange = (e) => {
    const file = e.target.files?.[0]
    setError('')

    if (!file) return

    if (
      file.type !== 'application/pdf' ||
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      setError('Passbook must be a PDF file.')
      e.target.value = ''
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setError('Passbook PDF must not exceed 10 MB.')
      e.target.value = ''
      return
    }

    setPassbookFile(file)
  }

  // Create employee, login and upload documents
  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const fullName = formData.fullName.trim()
    const contactNo = formData.contactNo.trim()

    if (!fullName) {
      setError('Employee name is required.')
      return
    }

    if (
      contactNo &&
      !/^(\+91)?[0-9]{10}$/.test(contactNo)
    ) {
      setError('Enter a valid 10 digit contact number.')
      return
    }

    if (!formData.password || formData.password.length < 8) {
      setError('Password must contain at least 8 characters.')
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Password and Confirm Password do not match.')
      return
    }

    let employeeCreated = false
    let loginCreated = false

    try {
      setLoading(true)

      // STEP 1: Create employee
      const employeeData = {
        fullName,
        joiningDate: formData.joiningDate || null,
        contactNo: contactNo || null,
        address: formData.address.trim() || null,
        bankAccountNo: formData.bankAccountNo.trim() || null,
        ifscCode: formData.ifscCode.trim().toUpperCase() || null,
      }

      const createdEmployee = await createEmployee(employeeData)
      employeeCreated = true

      const employeeId = createdEmployee?.employeeId
      const employeeCode = createdEmployee?.empCode

      if (!employeeId) {
        throw new Error(
          'Employee created, but Employee ID was not returned.'
        )
      }

      if (!employeeCode || String(employeeCode).trim().length < 3) {
        throw new Error(
          'Employee created, but a valid Employee Code was not returned. Login account was not created.'
        )
      }

      // STEP 2: Create login account
      const loginId = String(employeeCode).trim()

      await createEmployeeLogin({
        employeeId,
        loginId,
        email: null,
        password: formData.password,
        mustChangePassword: true,
      })

      loginCreated = true

      // STEP 3: Upload employee documents
      if (photoFile || passbookFile) {
        await uploadEmployeeFiles(
          employeeId,
          photoFile,
          passbookFile
        )
      }

      // STEP 4: Refresh employee list
      if (onCreated) {
        await onCreated(createdEmployee)
      }

      resetForm()
      onClose()

    } catch (err) {
      const message =
        err.response?.data?.message ||
        err.message ||
        'Something went wrong.'

      if (!employeeCreated) {
        setError(`Employee creation failed: ${message}`)
      } else if (!loginCreated) {
        setError(
          `Employee created, but login account creation failed: ${message}. Please check the employee record before retrying.`
        )
      } else {
        setError(
          `Employee and login account created, but document upload or list refresh failed: ${message}. Please check existing records before retrying.`
        )
      }
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div
      className={styles.overlay}
      onClick={loading ? undefined : onClose}
    >
      <div
        className={styles.drawer}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={styles.header}>
          <div>
            <h2>Add New Employee</h2>
            <p>Create employee details and login credentials</p>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            onClick={onClose}
            disabled={loading}
          >
            ×
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
          }}
        >
          <div className={styles.body}>

            {/* Basic Information */}
            <section>
              <h3>Basic Information</h3>

              <div>
                <label>Employee Name *</label>
                <input
                  type="text"
                  name="fullName"
                  placeholder="Enter employee name"
                  value={formData.fullName}
                  onChange={handleChange}
                  maxLength={100}
                  required
                />
              </div>

              <div>
                <label>Employee ID / Code</label>
                <input
                  type="text"
                  value="Automatically generated"
                  disabled
                />
              </div>

              <div>
                <label>Joining Date</label>
                <input
                  type="date"
                  name="joiningDate"
                  value={formData.joiningDate}
                  onChange={handleChange}
                />
              </div>
            </section>

            {/* Contact Information */}
            <section>
              <h3>Contact Information</h3>

              <div>
                <label>Contact Number</label>
                <input
                  type="tel"
                  name="contactNo"
                  placeholder="Enter contact number"
                  value={formData.contactNo}
                  onChange={handleChange}
                  maxLength={13}
                />
              </div>

              <div>
                <label>Address</label>
                <textarea
                  name="address"
                  placeholder="Enter complete address"
                  value={formData.address}
                  onChange={handleChange}
                  rows={3}
                  maxLength={300}
                />
              </div>
            </section>

            {/* Bank Details */}
            <section>
              <h3>Bank Details</h3>

              <div>
                <label>Bank Account Number</label>
                <input
                  type="text"
                  name="bankAccountNo"
                  placeholder="Enter bank account number"
                  value={formData.bankAccountNo}
                  onChange={handleChange}
                  maxLength={30}
                />
              </div>

              <div>
                <label>IFSC Code</label>
                <input
                  type="text"
                  name="ifscCode"
                  placeholder="Enter IFSC code"
                  value={formData.ifscCode}
                  onChange={handleChange}
                  maxLength={11}
                />
              </div>
            </section>

            {/* Employee Documents */}
            <section>
              <h3>Employee Documents</h3>

              <div>
                <label>Profile Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                />
                <small>
                  {photoFile
                    ? photoFile.name
                    : 'Select employee photo (Maximum 10 MB)'}
                </small>
              </div>

              <div>
                <label>Bank Passbook</label>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  onChange={handlePassbookChange}
                />
                <small>
                  {passbookFile
                    ? passbookFile.name
                    : 'Select passbook PDF (Maximum 10 MB)'}
                </small>
              </div>
            </section>

            {/* Login Account */}
            <section>
              <h3>Login Account</h3>

              <div>
                <label>Login ID</label>
                <input
                  type="text"
                  value="Employee Code (auto-generated)"
                  disabled
                />
              </div>

              <div>
                <label>Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Create login password"
                  value={formData.password}
                  onChange={handleChange}
                  autoComplete="new-password"
                  required
                />
              </div>

              <div>
                <label>Confirm Password *</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Confirm login password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  autoComplete="new-password"
                  required
                />
              </div>

              <label>
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                />
                Show password
              </label>

              <p>
                Employee must change this password on first login.
                Individual permissions can be assigned separately.
              </p>
            </section>

            {/* Error */}
            {error && (
              <p role="alert">
                {error}
              </p>
            )}
          </div>

          {/* Footer */}
          <div
            style={{
              padding: '18px 28px',
              borderTop: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              background: '#ffffff',
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              style={{
                padding: '11px 18px',
                border: '1px solid #dbe3ef',
                borderRadius: '9px',
                background: '#ffffff',
                color: '#334155',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              style={{
                padding: '11px 20px',
                border: 'none',
                borderRadius: '9px',
                background: loading ? '#64748b' : '#1e3a8a',
                color: '#ffffff',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? 'Creating...' : 'Create Employee'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default EmployeeCreateDrawer
