import { useEffect, useState } from 'react'

import { useParams, useNavigate, useLocation } from 'react-router-dom'

import api from '../../services/api'



import {

  ArrowLeft,

  User,

  AlertCircle,

  Upload,

  Pencil,

  Save,

  X,

  Trash2,

  FileText,

  Image as ImageIcon,

  Eye,

} from 'lucide-react'



import {

  getEmployeeById,

  uploadEmployeeFiles,

  updateEmployee,

  deleteEmployee,

} from './employeeService'



const API_BASE = 'https\://localhost:7023'



const cardStyle = {

  background: '#ffffff',

  border: '1px solid #e8edf4',

  borderRadius: '16px',

  padding: '24px',

  boxShadow: '0 4px 18px rgba(15,23,42,0.04)',

}



const inputStyle = {

  width: '100%',

  padding: '11px 13px',

  border: '1px solid #dbe2ea',

  borderRadius: '9px',

  fontSize: '14px',

  outline: 'none',

  boxSizing: 'border-box',

  background: '#fff',

}



const primaryButton = {

  display: 'inline-flex',

  alignItems: 'center',

  justifyContent: 'center',

  gap: '8px',

  padding: '11px 17px',

  background: '#1e3a8a',

  color: '#fff',

  border: 'none',

  borderRadius: '9px',

  fontWeight: 600,

  cursor: 'pointer',

}
//Field component EmployeeProfile ke bahar rakha hai//Taaki typing ke waqt input focus lose na ho.
const Field = ({ label, name, type = 'text', value, onChange }) => (

  <label

    style={{

      display: 'flex',

      flexDirection: 'column',

      gap: '7px',

      color: '#475569',

      fontSize: '13px',

      fontWeight: 600,

    }}

  >

    {label}

    <input

      style={inputStyle}

      type={type}

      name={name}

      value={value ?? ''}

      onChange={onChange}

    />

  </label>

)



function EmployeeProfile() {

  const authUser = JSON.parse(sessionStorage.getItem('authUser') || '{}')

  // Normalize permissions so casing/extra spaces do not break RBAC checks.
  const permissions = Array.isArray(authUser.permissions)
    ? authUser.permissions.map(permission =>
        String(permission).trim().toLowerCase()
      )
    : []

  const canView = permissions.includes('employee.view')
  const canEdit = permissions.includes('employee.update')
  const canDelete = permissions.includes('employee.delete')
//Main Admin ka permanent User ID = 1
  const isMainAdmin = Number(authUser.userId) === 1



  const { employeeId } = useParams()

  const navigate = useNavigate()

  const location = useLocation()



  const employeeName = location.state?.employeeName || ''



  const [employee, setEmployee] = useState(null)

  const [formData, setFormData] = useState({})



  const [loading, setLoading] = useState(true)

  const [saving, setSaving] = useState(false)

  const [deleting, setDeleting] = useState(false)

  const [isEditing, setIsEditing] = useState(false)

  const [showDocuments, setShowDocuments] = useState(true)



  const [photoFile, setPhotoFile] = useState(null)

  const [passbookFile, setPassbookFile] = useState(null)



  const [message, setMessage] = useState('')

  const [error, setError] = useState('')
//Admin Password Reset states
  const [newPassword, setNewPassword] = useState('')

  const [confirmPassword, setConfirmPassword] = useState('')

  const [resettingPassword, setResettingPassword] = useState(false)

  const [showResetForm, setShowResetForm] = useState(false)
//Fetch Employee
  const fetchEmployee = async () => {

    try {

      setLoading(true)

      setError('')



      const data = await getEmployeeById(employeeId, employeeName)



      setEmployee(data)



      setFormData({

        employeeId: data.employeeId,

        empCode: data.empCode || '',

        fullName: data.fullName || '',

        contactNo: data.contactNo || '',

        joiningDate: data.joiningDate

          ? String(data.joiningDate).split('T')[0]

          : '',

        address: data.address || '',

        bankAccountNo: data.bankAccountNo || '',

        ifscCode: data.ifscCode || '',

      })

    } catch (err) {

      setEmployee(null)

      setError(

        err.response?.data?.message ||

        'Unable to load employee details.'

      )

    } finally {

      setLoading(false)

    }

  }



  useEffect(() => {

    fetchEmployee()

  }, [employeeId, employeeName])
//File URL
  const getFileUrl = (path) => {

    if (!path) return ''

    return `${API_BASE}/${path.replace(/^\/+/, '')}`

  }
//Format Date
  const formatDate = (date) => {

    if (!date) return '-'



    return new Date(`${String(date).split('T')[0]}T00:00:00`)

      .toLocaleDateString('en-IN')

  }
//Form Field Change
  const handleFieldChange = (e) => {

    const { name, value } = e.target

    setFormData(prev => ({ ...prev, [name]: value }))

  }
//Cancel Edit
  const cancelEdit = () => {

    setIsEditing(false)

    setPhotoFile(null)

    setPassbookFile(null)

    setMessage('')

    setError('')

    fetchEmployee()

  }
//Save Employee
  const handleSave = async () => {

    if (!canEdit) {
      setError('You do not have permission to update employee details.')
      return
    }

    if (!formData.fullName?.trim()) {

      setError('Employee name is required.')

      return

    }



    if (

      formData.contactNo &&

      !/^(\\+91)?[0-9]{10}$/.test(formData.contactNo.trim())

    ) {

      setError('Enter a valid 10 digit contact number.')

      return

    }



    try {

      setSaving(true)

      setError('')

      setMessage('')



      await updateEmployee({

        ...employee,

        ...formData,

        employeeId: Number(employeeId),

        fullName: formData.fullName.trim(),

        contactNo: formData.contactNo.trim(),

        empCode: formData.empCode.trim(),

        bankAccountNo: formData.bankAccountNo.trim(),

        ifscCode: formData.ifscCode.trim().toUpperCase(),

        address: formData.address.trim(),

        joiningDate: formData.joiningDate || null,

      })



      if (photoFile || passbookFile) {

        await handleDocumentUpload()

      }



      await fetchEmployee()



      setIsEditing(false)

      setPhotoFile(null)

      setPassbookFile(null)

      setMessage('Employee profile updated successfully.')

    } catch (err) {

      setError(

        err.response?.data?.message ||

        err.message ||

        'Unable to update employee profile.'

      )

    } finally {

      setSaving(false)

    }

  }
//Document Upload
  const handleDocumentUpload = async () => {

    if (!canEdit) {
      throw new Error('You do not have permission to upload or replace employee documents.')
    }

    if (photoFile && photoFile.size > 10 * 1024 * 1024) {

      throw new Error('Photo size must be less than 10 MB.')

    }



    if (passbookFile && passbookFile.size > 10 * 1024 * 1024) {

      throw new Error('Passbook size must be less than 10 MB.')

    }



    if (photoFile && !photoFile.type.startsWith('image/')) {

      throw new Error('Please select a valid image file.')

    }



    const allowedPassbookTypes = [

      'application/pdf',

      'image/jpeg',

      'image/png',

      'image/webp',

    ]



    if (

      passbookFile &&

      !allowedPassbookTypes.includes(passbookFile.type)

    ) {

      throw new Error('Passbook must be PDF, JPG, PNG or WEBP.')

    }



    await uploadEmployeeFiles(employeeId, photoFile, passbookFile)

  }
//Delete Employee//Smart Delete Employee
const handleDelete = async () => {

    if (!canDelete) {
      setError('You do not have permission to delete this employee.')
      return
    }

    const confirmed = window.confirm(

      `Are you sure you want to delete ${employee.fullName}?`

    )



    if (!confirmed) return



    try {

      setDeleting(true)

      setError('')

      setMessage('')



      const result = await deleteEmployee(

        Number(employee.employeeId),

        employee.fullName

      )
//Case 1: Employee permanently deleted
      if (result.code === 1) {

        alert('Employee permanently deleted successfully.')

      }
//Case 2: Employee deactivated due to linked records
      else if (result.code === 2) {

        alert(

          'Employee deactivated successfully because linked records exist. Historical records are safe.'

        )

      }
//Other response
      else {

        setError(result.message || 'Unable to delete employee.')

        setDeleting(false)

        return

      }



      navigate('/employees')



    } catch (err) {

      console.error('DELETE EMPLOYEE ERROR:', err)

      console.error('API RESPONSE:', err.response?.data)



      setError(

        err.response?.data?.message ||

        err.response?.data?.title ||

        err.message ||

        'Unable to delete employee.'

      )



      setDeleting(false)

    }

  }
//==========================================//MAIN ADMIN - EMPLOYEE PASSWORD RESET//==========================================
  const handleAdminResetPassword = async (e) => {

    e.preventDefault()



    if (!isMainAdmin) {

      setError('Only the Main Admin can reset employee passwords.')

      return

    }
//Employee API response se User ID milegi
    const targetUserId = Number(employee?.userId)



    if (!targetUserId || targetUserId <= 0) {

      setError('This employee does not have a login account.')

      return

    }
//Main Admin ka password yahan reset nahi hoga
    if (targetUserId === 1) {

      setError(

        'Main Admin password cannot be reset from an employee profile.'

      )

      return

    }



    if (newPassword.length < 8 || newPassword.length > 72) {

      setError('Password must be between 8 and 72 characters.')

      return

    }



    if (newPassword !== confirmPassword) {

      setError('New password and Confirm Password do not match.')

      return

    }



    const confirmed = window.confirm(

      `Reset password for ${employee.fullName}? The employee will need to change it at next login.`

    )



    if (!confirmed) return



    try {

      setResettingPassword(true)

      setError('')

      setMessage('')
//Connected Backend API
      const response = await api.post('/auth/admin-reset-password', {

        userId: targetUserId,

        newPassword,

        confirmPassword,

      })



      setMessage(

        response.data?.message ||

        'Password reset successfully. Employee must change password at next login.'

      )



      setNewPassword('')

      setConfirmPassword('')

      setShowResetForm(false)

    } catch (err) {

      setError(

        err.response?.data?.message ||

        err.response?.data?.title ||

        err.message ||

        'Unable to reset employee password.'

      )

    } finally {

      setResettingPassword(false)

    }

  }
//Detail Component
  const Detail = ({ label, value }) => (

    <div style={{ minWidth: 0 }}>

      <div

        style={{

          color: '#8491a5',

          fontSize: '12px',

          fontWeight: 600,

          marginBottom: '7px',

          textTransform: 'uppercase',

          letterSpacing: '0.4px',

        }}

      >

        {label}

      </div>



      <div

        style={{

          color: '#172033',

          fontSize: '14px',

          fontWeight: 600,

          overflowWrap: 'anywhere',

        }}

      >

        {value || '-'}

      </div>

    </div>

  )



  if (!canView) {
    return (
      <div style={{ padding: 30, minHeight: '100vh', background: '#f5f7fb' }}>
        <div style={{ ...cardStyle, maxWidth: '650px', margin: '40px auto' }}>
          <AlertCircle color="#dc2626" />
          <h2 style={{ color: '#172033', marginBottom: '8px' }}>Access Denied</h2>
          <p style={{ color: '#64748b' }}>
            You do not have permission to view employee profiles.
          </p>
          <button style={primaryButton} onClick={() => navigate('/employees')}>
            Back to Employees
          </button>
        </div>
      </div>
    )
  }

  if (loading) {

    return (

      <div style={{ padding: 30 }}>

        Loading employee profile...

      </div>

    )

  }



  if (error && !employee) {

    return (

      <div style={{ padding: 24 }}>

        <AlertCircle color="#dc2626" />

        <p>{error}</p>



        <button onClick={fetchEmployee}>

          Try Again

        </button>



        <button onClick={() => navigate('/employees')}>

          Back to Employees

        </button>

      </div>

    )

  }



  if (!employee) return null



  return (

    <div

      style={{

        minHeight: '100vh',

        background: '#f5f7fb',

        padding: '26px',

        boxSizing: 'border-box',

      }}

    >

      <div style={{ maxWidth: '1150px', margin: '0 auto' }}>



        {/* Back Button */}

        <button

          onClick={() => navigate('/employees')}

          style={{

            display: 'flex',

            alignItems: 'center',

            gap: '8px',

            border: 'none',

            background: 'transparent',

            color: '#475569',

            cursor: 'pointer',

            marginBottom: '22px',

            fontWeight: 600,

          }}

        >

          <ArrowLeft size={17} />

          Back to Employees

        </button>



        {/* Success Message */}

        {message && (

          <div

            style={{

              padding: '13px 16px',

              marginBottom: '16px',

              borderRadius: '10px',

              color: '#166534',

              background: '#dcfce7',

              fontSize: '14px',

            }}

          >

            {message}

          </div>

        )}



        {/* Error Message */}

        {error && (

          <div

            style={{

              padding: '13px 16px',

              marginBottom: '16px',

              borderRadius: '10px',

              color: '#b91c1c',

              background: '#fee2e2',

              fontSize: '14px',

            }}

          >

            {error}

          </div>

        )}



        {/* Profile Header */}

        <div

          style={{

            ...cardStyle,

            display: 'flex',

            alignItems: 'center',

            justifyContent: 'space-between',

            gap: '20px',

            flexWrap: 'wrap',

            marginBottom: '20px',

          }}

        >

          <div

            style={{

              display: 'flex',

              alignItems: 'center',

              gap: '18px',

              flexWrap: 'wrap',

            }}

          >

            <div

              style={{

                width: '88px',

                height: '88px',

                borderRadius: '18px',

                overflow: 'hidden',

                background: '#eff6ff',

                display: 'flex',

                alignItems: 'center',

                justifyContent: 'center',

                border: '1px solid #dbeafe',

              }}

            >

              {employee.photoFileUrl ? (

                <img

                  src={getFileUrl(employee.photoFileUrl)}

                  alt={employee.fullName}

                  style={{

                    width: '100%',

                    height: '100%',

                    objectFit: 'cover',

                  }}

                />

              ) : (

                <User size={38} color="#1e3a8a" />

              )}

            </div>



            <div>

              <h1

                style={{

                  margin: '0 0 7px',

                  color: '#172033',

                  fontSize: '25px',

                }}

              >

                {employee.fullName}

              </h1>



              <p

                style={{

                  margin: 0,

                  color: '#64748b',

                  fontSize: '13px',

                }}

              >

                Employee Code: {employee.empCode || '-'}

                {' · '}

                ID: {employee.employeeId}

              </p>



              <span

                style={{

                  display: 'inline-block',

                  marginTop: '10px',

                  padding: '5px 10px',

                  borderRadius: '20px',

                  background: '#ecfdf5',

                  color: '#047857',

                  fontSize: '11px',

                  fontWeight: 700,

                }}

              >

                EMPLOYEE PROFILE

              </span>

            </div>

          </div>



          {/* Profile Actions */}

          <div

            style={{

              display: 'flex',

              gap: '9px',

              flexWrap: 'wrap',

            }}

          >

            {!isEditing && canEdit && (

              <button

                style={primaryButton}

                onClick={() => {

                  setError('')

                  setMessage('')

                  setIsEditing(true)

                }}

              >

                <Pencil size={16} />

                Edit Profile

              </button>

            )}



            {isEditing && (

              <>

                <button

                  style={{

                    ...primaryButton,

                    background: '#15803d',

                    opacity: saving ? 0.6 : 1,

                  }}

                  disabled={saving}

                  onClick={handleSave}

                >

                  <Save size={16} />

                  {saving ? 'Saving...' : 'Save Changes'}

                </button>



                <button

                  style={{

                    ...primaryButton,

                    background: '#64748b',

                  }}

                  disabled={saving}

                  onClick={cancelEdit}

                >

                  <X size={16} />

                  Cancel

                </button>

              </>

            )}



            {!isEditing && canDelete && (

              <button

                style={{

                  ...primaryButton,

                  background: '#fff1f2',

                  color: '#be123c',

                  border: '1px solid #fecdd3',

                }}

                onClick={handleDelete}

                disabled={deleting}

              >

                <Trash2 size={16} />

                {deleting ? 'Deleting...' : 'Delete'}

              </button>

            )}

          </div>

        </div>



        {/* Personal & Employment Details */}

        <div style={{ ...cardStyle, marginBottom: '20px' }}>

          <div

            style={{

              display: 'flex',

              alignItems: 'center',

              gap: '10px',

              marginBottom: '24px',

            }}

          >

            <div

              style={{

                padding: '9px',

                borderRadius: '10px',

                background: '#eff6ff',

                color: '#1d4ed8',

              }}

            >

              <User size={19} />

            </div>



            <div>

              <h3 style={{ margin: 0, color: '#172033' }}>

                Personal & Employment Details

              </h3>



              <p

                style={{

                  margin: '4px 0 0',

                  fontSize: '12px',

                  color: '#94a3b8',

                }}

              >

                Employee basic information

              </p>

            </div>

          </div>



          <div

            style={{

              display: 'grid',

              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',

              gap: '25px 28px',

            }}

          >

            {isEditing ? (

              <>

                <Field

                  label="Full Name"

                  name="fullName"

                  value={formData.fullName}

                  onChange={handleFieldChange}

                />



                <Field

                  label="Employee Code"

                  name="empCode"

                  value={formData.empCode}

                  onChange={handleFieldChange}

                />



                <Field

                  label="Contact Number"

                  name="contactNo"

                  value={formData.contactNo}

                  onChange={handleFieldChange}

                />



                <Field

                  label="Joining Date"

                  name="joiningDate"

                  type="date"

                  value={formData.joiningDate}

                  onChange={handleFieldChange}

                />



                <Field

                  label="Address"

                  name="address"

                  value={formData.address}

                  onChange={handleFieldChange}

                />

              </>

            ) : (

              <>

                <Detail label="Full Name" value={employee.fullName} />



                <Detail label="Employee Code" value={employee.empCode} />



                {/* User ID from Employee API */}

                <Detail

                  label="User ID"

                  value={employee.userId ?? '-'}

                />



                <Detail

                  label="Contact Number"

                  value={employee.contactNo}

                />



                <Detail

                  label="Joining Date"

                  value={formatDate(employee.joiningDate)}

                />



                <Detail

                  label="Address"

                  value={employee.address}

                />

              </>

            )}

          </div>

        </div>



            {/* Bank Details */}

        <div style={{ ...cardStyle, marginBottom: '20px' }}>

          <div

            style={{

              display: 'flex',

              alignItems: 'center',

              gap: '10px',

              marginBottom: '24px',

            }}

          >

            <div

              style={{

                padding: '9px',

                borderRadius: '10px',

                background: '#f0fdf4',

                color: '#15803d',

              }}

            >

              <FileText size={19} />

            </div>



            <div>

              <h3 style={{ margin: 0, color: '#172033' }}>

                Bank Details

              </h3>



              <p

                style={{

                  margin: '4px 0 0',

                  fontSize: '12px',

                  color: '#94a3b8',

                }}

              >

                Employee banking information

              </p>

            </div>

          </div>



          <div

            style={{

              display: 'grid',

              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',

              gap: '25px 28px',

            }}

          >

            {isEditing ? (

              <>

                <Field

                  label="Bank Account Number"

                  name="bankAccountNo"

                  value={formData.bankAccountNo}

                  onChange={handleFieldChange}

                />



                <Field

                  label="IFSC Code"

                  name="ifscCode"

                  value={formData.ifscCode}

                  onChange={handleFieldChange}

                />

              </>

            ) : (

              <>

                <Detail

                  label="Bank Account Number"

                  value={employee.bankAccountNo}

                />



                <Detail

                  label="IFSC Code"

                  value={employee.ifscCode}

                />

              </>

            )}

          </div>

        </div>



        {/* Employee Documents */}

        {canView && (

          <div style={cardStyle}>

            <div

              style={{

                display: 'flex',

                justifyContent: 'space-between',

                alignItems: 'center',

                gap: '12px',

                flexWrap: 'wrap',

                marginBottom: '20px',

              }}

            >

              <div

                style={{

                  display: 'flex',

                  alignItems: 'center',

                  gap: '10px',

                }}

              >

                <div

                  style={{

                    padding: '9px',

                    borderRadius: '10px',

                    background: '#fff7ed',

                    color: '#c2410c',

                  }}

                >

                  <FileText size={19} />

                </div>



                <div>

                  <h3 style={{ margin: 0, color: '#172033' }}>

                    Employee Documents

                  </h3>



                  <p

                    style={{

                      margin: '4px 0 0',

                      fontSize: '12px',

                      color: '#94a3b8',

                    }}

                  >

                    Profile photo and Passbook

                  </p>

                </div>

              </div>



              <button

                onClick={() => setShowDocuments(!showDocuments)}

                style={{

                  ...primaryButton,

                  background: '#f1f5f9',

                  color: '#334155',

                }}

              >

                <Eye size={16} />

                {showDocuments ? 'Hide Documents' : 'View Documents'}

              </button>

            </div>



            {showDocuments && (

              <div

                style={{

                  display: 'grid',

                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',

                  gap: '16px',

                }}

              >

                {/* Profile Photo */}

                <div

                  style={{

                    padding: '18px',

                    border: '1px solid #e8edf4',

                    borderRadius: '12px',

                    background: '#fbfcfe',

                  }}

                >

                  <div

                    style={{

                      display: 'flex',

                      alignItems: 'center',

                      gap: '9px',

                      marginBottom: '13px',

                      color: '#475569',

                      fontWeight: 600,

                      fontSize: '13px',

                    }}

                  >

                    <ImageIcon size={17} />

                    Profile Photo

                  </div>



                  {employee.photoFileUrl ? (

                    <a

                      href={getFileUrl(employee.photoFileUrl)}

                      target="_blank"

                      rel="noreferrer"

                      style={{ color: '#1d4ed8', fontSize: '13px' }}

                    >

                      View Current Photo

                    </a>

                  ) : (

                    <span style={{ color: '#94a3b8', fontSize: '13px' }}>

                      Photo not uploaded

                    </span>

                  )}

                </div>



                  {/* Passbook */}

                <div

                  style={{

                    padding: '18px',

                    border: '1px solid #e8edf4',

                    borderRadius: '12px',

                    background: '#fbfcfe',

                  }}

                >

                  <div

                    style={{

                      display: 'flex',

                      alignItems: 'center',

                      gap: '9px',

                      marginBottom: '13px',

                      color: '#475569',

                      fontWeight: 600,

                      fontSize: '13px',

                    }}

                  >

                    <FileText size={17} />

                    Passbook

                  </div>



                  {employee.passbookFileUrl ? (

                    <a

                      href={getFileUrl(employee.passbookFileUrl)}

                      target="_blank"

                      rel="noreferrer"

                      style={{ color: '#1d4ed8', fontSize: '13px' }}

                    >

                      View Passbook

                    </a>

                  ) : (

                    <span style={{ color: '#94a3b8', fontSize: '13px' }}>

                      Passbook not uploaded

                    </span>

                  )}

                </div>

              </div>

            )}

          </div>

        )}



        {/* Upload / Replace Documents */}

        {isEditing && canEdit && (

          <div style={{ ...cardStyle, marginTop: '20px' }}>

            <div

              style={{

                display: 'flex',

                alignItems: 'center',

                gap: '10px',

                marginBottom: '20px',

              }}

            >

              <div

                style={{

                  padding: '9px',

                  borderRadius: '10px',

                  background: '#eff6ff',

                  color: '#1d4ed8',

                }}

              >

                <Upload size={19} />

              </div>



              <div>

                <h3 style={{ margin: 0, color: '#172033' }}>

                  Update Employee Documents

                </h3>



                <p

                  style={{

                    margin: '4px 0 0',

                    color: '#94a3b8',

                    fontSize: '12px',

                  }}

                >

                  Select new files to replace existing documents

                </p>

              </div>

            </div>



            <div

              style={{

                display: 'grid',

                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',

                gap: '18px',

              }}

            >

              {/* New Profile Photo */}

              <label

                style={{

                  display: 'flex',

                  flexDirection: 'column',

                  gap: '10px',

                  padding: '18px',

                  border: '1px dashed #bfdbfe',

                  borderRadius: '12px',

                  background: '#f8fbff',

                  color: '#334155',

                  fontSize: '13px',

                  fontWeight: 600,

                }}

              >

                <span

                  style={{

                    display: 'flex',

                    gap: '8px',

                    alignItems: 'center',

                  }}

                >

                  <ImageIcon size={17} color="#2563eb" />

                  New Profile Photo

                </span>



                <input

                  id="employee-photo"

                  type="file"

                  accept="image/*"

                  onChange={e =>

                    setPhotoFile(e.target.files?.[0] || null)

                  }

                />



                <span

                  style={{

                    color: '#64748b',

                    fontWeight: 400,

                    overflowWrap: 'anywhere',

                  }}

                >

                  {photoFile?.name || 'Choose a new photo'}

                </span>

              </label>



              {/* New Passbook */}

              <label

                style={{

                  display: 'flex',

                  flexDirection: 'column',

                  gap: '10px',

                  padding: '18px',

                  border: '1px dashed #bfdbfe',

                  borderRadius: '12px',

                  background: '#f8fbff',

                  color: '#334155',

                  fontSize: '13px',

                  fontWeight: 600,

                }}

              >

                <span

                  style={{

                    display: 'flex',

                    gap: '8px',

                    alignItems: 'center',

                  }}

                >

                  <FileText size={17} color="#2563eb" />

                  New Passbook

                </span>



                <input

                  id="employee-passbook"

                  type="file"

                  accept="application/pdf,image/jpeg,image/png,image/webp"

                  onChange={e =>

                    setPassbookFile(e.target.files?.[0] || null)

                  }

                />



                <span

                  style={{

                    color: '#64748b',

                    fontWeight: 400,

                    overflowWrap: 'anywhere',

                  }}

                >

                  {passbookFile?.name || 'Choose a Passbook file'}

                </span>

              </label>

            </div>



            <p

              style={{

                color: '#94a3b8',

                fontSize: '12px',

                marginTop: '16px',

              }}

            >

              Maximum file size: 10 MB per file. Photo: image format.

              Passbook: PDF, JPG, PNG or WEBP.

            </p>

          </div>

        )}



        {/* ======================================*

*&#xA0;           ACCOUNT SECURITY - MAIN ADMIN ONLY*

*&#xA0;       ====================================== */}



        {isMainAdmin && (

          <div

            style={{

              ...cardStyle,

              marginTop: '20px',

              borderColor: '#dbeafe',

            }}

          >

            <div

              style={{

                display: 'flex',

                alignItems: 'center',

                justifyContent: 'space-between',

                gap: '12px',

                flexWrap: 'wrap',

                marginBottom: '12px',

              }}

            >

              <div>

                <h3 style={{ margin: '0 0 6px', color: '#172033' }}>

                  Account Security

                </h3>



                <p

                  style={{

                    margin: 0,

                    color: '#64748b',

                    fontSize: '13px',

                  }}

                >

                  Reset this employee's login password. The old password

                  will not be shown.

                </p>

              </div>



              {/* Reset Password Button */}

              {Number(employee.userId) > 1 && (

                <button

                  type="button"

                  style={primaryButton}

                  onClick={() => {

                    setError('')

                    setMessage('')

                    setShowResetForm(prev => !prev)

                  }}

                >

                  {showResetForm ? 'Cancel Reset' : 'Reset Password'}

                </button>

              )}

            </div>



            {/* Employee has no login account */}

            {!employee.userId && (

              <p

                style={{

                  margin: 0,

                  color: '#b45309',

                  fontSize: '13px',

                }}

              >

                This employee does not have a login account.

              </p>

            )}



            {/* Main Admin account protection */}

            {Number(employee.userId) === 1 && (

              <p

                style={{

                  margin: 0,

                  color: '#b91c1c',

                  fontSize: '13px',

                }}

              >

                Main Admin account password cannot be reset from this page.

              </p>

            )}



            {/* Password Reset Form */}

            {showResetForm && Number(employee.userId) > 1 && (

              <form onSubmit={handleAdminResetPassword}>

                <div

                  style={{

                    display: 'grid',

                    gridTemplateColumns:

                      'repeat(auto-fit, minmax(220px, 1fr))',

                    gap: '16px',

                    marginTop: '18px',

                  }}

                >

                  <label

                    style={{

                      display: 'flex',

                      flexDirection: 'column',

                      gap: '7px',

                      color: '#475569',

                      fontSize: '13px',

                      fontWeight: 600,

                    }}

                  >

                    New Password



                    <input

                      style={inputStyle}

                      type="password"

                      autoComplete="new-password"

                      value={newPassword}

                      onChange={e => setNewPassword(e.target.value)}

                      minLength={8}

                      maxLength={72}

                      required

                      placeholder="Enter new password"

                    />

                  </label>



                  <label

                    style={{

                      display: 'flex',

                      flexDirection: 'column',

                      gap: '7px',

                      color: '#475569',

                      fontSize: '13px',

                      fontWeight: 600,

                    }}

                  >

                    Confirm Password



                    <input

                      style={inputStyle}

                      type="password"

                      autoComplete="new-password"

                      value={confirmPassword}

                      onChange={e => setConfirmPassword(e.target.value)}

                      minLength={8}

                      maxLength={72}

                      required

                      placeholder="Confirm new password"

                    />

                  </label>

                </div>



                <p

                  style={{

                    color: '#64748b',

                    fontSize: '12px',

                    margin: '12px 0 16px',

                  }}

                >

                  After reset, the employee must set a new password when

                  they log in. Existing sessions will be invalidated.

                </p>



                <button

                  type="submit"

                  disabled={resettingPassword}

                  style={{

                    ...primaryButton,

                    background: '#b91c1c',

                    opacity: resettingPassword ? 0.6 : 1,

                    cursor: resettingPassword ? 'not-allowed' : 'pointer',

                  }}

                >

                  {resettingPassword

                    ? 'Resetting...'

                    : 'Confirm Password Reset'}

                </button>

              </form>

            )}

          </div>

        )}



      </div>

    </div>

  )

}



export default EmployeeProfile