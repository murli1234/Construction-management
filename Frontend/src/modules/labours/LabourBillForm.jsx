
import { useEffect, useState } from 'react'
import {
  X,
  FileText,
  ImagePlus,
  Loader2,
  CalendarDays,
  MapPin,
  Users
} from 'lucide-react'

import api from '../../services/api'

import {
  createLabourBill,
  updateLabourBill,
  uploadLabourBillPhoto
} from './labourBillingService'

import styles from './LabourBillForm.module.css'

const today = () => {
  const date = new Date()
  const offset = date.getTimezoneOffset()

  return new Date(date.getTime() - offset * 60000)
    .toISOString()
    .slice(0, 10)
}

const getPhotoUrl = (path) => {
  if (!path) return ''

  if (/^https?:\/\//i.test(path)) return path

  const baseUrl = api.defaults.baseURL || ''
  const serverRoot = baseUrl.replace(/\/api\/?$/i, '')

  return `${serverRoot}/${String(path).replace(/^\/+/, '')}`
}

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  'Something went wrong.'

export default function LabourBillForm({
  open,
  onClose,
  onSaved,
  labours = [],
  sites = [],
  bill = null
}) {
  const [billDate, setBillDate] = useState(today())
  const [labourId, setLabourId] = useState('')
  const [siteId, setSiteId] = useState('')
  const [remark, setRemark] = useState('')

  const [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')

  const [savedBillId, setSavedBillId] = useState(null)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  // Initialize form when opened
  useEffect(() => {
    if (!open) return

    setBillDate(
      bill?.billDate
        ? String(bill.billDate).substring(0, 10)
        : today()
    )

    setLabourId(bill?.labourId ? String(bill.labourId) : '')
    setSiteId(bill?.siteId ? String(bill.siteId) : '')
    setRemark(bill?.remark || '')

    setPhoto(null)
    setPhotoPreview('')
    setSavedBillId(bill?.billId || null)
    setError('')
  }, [open, bill])

  // Generate local image preview
  useEffect(() => {
    if (!photo) {
      setPhotoPreview('')
      return
    }

    const objectUrl = URL.createObjectURL(photo)
    setPhotoPreview(objectUrl)

    return () => URL.revokeObjectURL(objectUrl)
  }, [photo])

  const existingPhotoUrl = getPhotoUrl(bill?.billPhotoUrl)

  const resetForm = () => {
    setBillDate(today())
    setLabourId('')
    setSiteId('')
    setRemark('')
    setPhoto(null)
    setPhotoPreview('')
    setSavedBillId(null)
    setError('')
  }

  const handleClose = async () => {
    if (submitting) return

    // Refresh list if a bill was saved before closing
    if (savedBillId) {
      await onSaved?.()
    }

    resetForm()
    onClose()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (!billDate || !siteId || !labourId) {
      setError('Bill Date, Site and Labour are required.')
      return
    }

    if (photo && !photo.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      return
    }

    if (photo && photo.size > 10 * 1024 * 1024) {
      setError('Bill photo must not exceed 10 MB.')
      return
    }

    try {
      setSubmitting(true)

      const billData = {
        billDate,
        siteId: Number(siteId),
        labourId: Number(labourId),
        remark: remark.trim() || null,
        billPhotoUrl: bill?.billPhotoUrl || null
      }

      let billId = bill?.billId || savedBillId

      // 1. Save or update main bill
      if (billId) {
        await updateLabourBill({
          ...billData,
          billId: Number(billId)
        })
      } else {
        const result = await createLabourBill(billData)

        billId = result.billId

        if (!billId) {
          throw new Error('Bill ID was not returned by the server.')
        }

        // Retain ID so retry never creates a duplicate bill
        setSavedBillId(billId)
      }

      // 2. Upload / replace photo separately
      if (photo) {
        await uploadLabourBillPhoto(billId, photo)
      }

      await onSaved?.()

      resetForm()
      onClose()

    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  const previewUrl = photoPreview || existingPhotoUrl

  return (
    <>
      <div
        className={styles.overlay}
        onClick={handleClose}
      />

      <aside className={styles.drawer}>
        <form
          className={styles.form}
          onSubmit={handleSubmit}
        >

          {/* Header */}
          <div className={styles.header}>
            <div>
              <span className={styles.eyebrow}>
                LABOUR MANAGEMENT
              </span>

              <h2>
                {bill ? 'Edit Labour Bill' : 'Create Labour Bill'}
              </h2>

              <p>
                Enter bill information and upload the bill photo.
              </p>
            </div>

            <button
              type="button"
              className={styles.closeButton}
              onClick={handleClose}
              disabled={submitting}
              aria-label="Close form"
            >
              <X size={20} />
            </button>
          </div>

          {/* Form Body */}
          <div className={styles.body}>

            {error && (
              <div className={styles.error}>
                {error}
              </div>
            )}

            {/* Bill Information */}
            <section className={styles.section}>

              <div className={styles.sectionHeading}>
                <FileText size={18} />
                <h3>Bill Information</h3>
              </div>

              <div className={styles.fieldGrid}>

                <div className={styles.field}>
                  <label>
                    <CalendarDays size={14} />
                    Bill Date *
                  </label>

                  <input
                    type="date"
                    value={billDate}
                    onChange={(event) =>
                      setBillDate(event.target.value)
                    }
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label>
                    <MapPin size={14} />
                    Site *
                  </label>

                  <select
                    value={siteId}
                    onChange={(event) =>
                      setSiteId(event.target.value)
                    }
                    required
                  >
                    <option value="">Select Site</option>

                    {sites.map((site) => (
                      <option
                        key={site.siteId}
                        value={site.siteId}
                      >
                        {site.siteName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label>
                    <Users size={14} />
                    Labour *
                  </label>

                  <select
                    value={labourId}
                    onChange={(event) =>
                      setLabourId(event.target.value)
                    }
                    required
                  >
                    <option value="">Select Labour</option>

                    {labours.map((labour) => (
                      <option
                        key={labour.labourId}
                        value={labour.labourId}
                      >
                        {labour.labourName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Remark</label>

                  <textarea
                    maxLength={500}
                    rows={3}
                    placeholder="Enter bill remark..."
                    value={remark}
                    onChange={(event) =>
                      setRemark(event.target.value)
                    }
                  />
                </div>

              </div>
            </section>

            {/* Bill Photo */}
            <section className={styles.section}>

              <div className={styles.sectionHeading}>
                <ImagePlus size={18} />
                <h3>Bill Photo</h3>
              </div>

              <label className={styles.uploadBox}>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(event) =>
                    setPhoto(event.target.files?.[0] || null)
                  }
                />

                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Bill preview"
                    className={styles.photoPreview}
                  />
                ) : (
                  <>
                    <ImagePlus size={32} />

                    <strong>
                      Upload bill photo
                    </strong>

                    <span>
                      JPG, PNG or other image format · Maximum 10 MB
                    </span>
                  </>
                )}
              </label>

              {previewUrl && (
                <p className={styles.photoHint}>
                  {photo
                    ? 'New photo selected. It will replace the existing photo after saving.'
                    : 'Existing bill photo. Choose another image to replace it.'}
                </p>
              )}

            </section>

            <div className={styles.infoNote}>
              <FileText size={16} />
              <span>
                Work Type, Quantity, Rate and Amount will be added
                separately inside this bill after saving.
              </span>
            </div>

          </div>

          {/* Footer */}
          <div className={styles.footer}>

            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleClose}
              disabled={submitting}
            >
              Cancel
            </button>

            <button
              type="submit"
              className={styles.saveButton}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className={styles.spinner} />
                  Saving...
                </>
              ) : (
                <>
                  <FileText size={16} />
                  {bill ? 'Update Bill' : 'Save Bill'}
                </>
              )}
            </button>

          </div>

        </form>
      </aside>
    </>
  )
}
