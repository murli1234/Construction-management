
import { useEffect, useMemo, useState } from 'react'
import {
  X,
  Plus,
  Search,
  Trash2,
  ClipboardList,
  Loader2
} from 'lucide-react'

import {
  getWorkTypeDropdown,
  createWorkType,
  createLabourBillItem,
  updateLabourBillItem
} from './labourBillingService'

import styles from './LabourBillItemForm.module.css'

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  'Something went wrong.'

export default function LabourBillItemForm({
  open,
  onClose,
  onSaved,
  billId,
  item = null
}) {
  const [workTypes, setWorkTypes] = useState([])

  const [workTypeId, setWorkTypeId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [rate, setRate] = useState('')

  const [search, setSearch] = useState('')
  const [dropdownOpen, setDropdownOpen] = useState(false)

  const [newTypeOpen, setNewTypeOpen] = useState(false)
  const [newTypeName, setNewTypeName] = useState('')

  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return

    setWorkTypeId(item?.workTypeId ? String(item.workTypeId) : '')
    setQuantity(
      item?.quantity !== null && item?.quantity !== undefined
        ? String(item.quantity)
        : ''
    )
    setRate(
      item?.rate !== null && item?.rate !== undefined
        ? String(item.rate)
        : ''
    )

    setSearch('')
    setDropdownOpen(false)
    setNewTypeOpen(false)
    setNewTypeName('')
    setError('')

    const loadWorkTypes = async () => {
      try {
        setLoading(true)
        const data = await getWorkTypeDropdown()
        setWorkTypes(data || [])
      } catch (err) {
        setError(getErrorMessage(err))
      } finally {
        setLoading(false)
      }
    }

    loadWorkTypes()
  }, [open, item])

  const filteredWorkTypes = useMemo(() => {
    const query = search.trim().toLowerCase()

    if (!query) return workTypes

    return workTypes.filter((type) =>
      (type.workTypeName || '').toLowerCase().includes(query)
    )
  }, [workTypes, search])

  const selectedWorkType = workTypes.find(
    (type) => Number(type.workTypeId) === Number(workTypeId)
  )

  const amount = Number(quantity || 0) * Number(rate || 0)
  const finalAmount = Math.round(amount * 100) / 100

  const resetForm = () => {
    setWorkTypeId('')
    setQuantity('')
    setRate('')
    setSearch('')
    setDropdownOpen(false)
    setNewTypeOpen(false)
    setNewTypeName('')
    setError('')
  }

  const handleClose = () => {
    if (saving) return

    resetForm()
    onClose()
  }

  const handleCreateWorkType = async () => {
    const name = newTypeName.trim()

    if (!name) {
      setError('Work type name is required.')
      return
    }

    try {
      setError('')
      setSaving(true)

      const created = await createWorkType(name)

      setWorkTypes((previous) => [
        ...previous,
        created
      ])

      setWorkTypeId(String(created.workTypeId))
      setSearch('')
      setDropdownOpen(false)
      setNewTypeOpen(false)
      setNewTypeName('')

    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')

    if (!billId) {
      setError('Parent Labour Bill ID is missing.')
      return
    }

    if (!workTypeId) {
      setError('Please select a Work Type.')
      return
    }

    if (quantity === '' || rate === '') {
      setError('Quantity and Rate are required.')
      return
    }

    const qty = Number(quantity)
    const itemRate = Number(rate)

    if (!Number.isFinite(qty) || !Number.isFinite(itemRate)) {
      setError('Enter valid Quantity and Rate.')
      return
    }

    const calculatedAmount = Number((qty * itemRate).toFixed(2))

    const itemData = {
      billId: Number(billId),
      workTypeId: Number(workTypeId),
      quantity: qty,
      rate: itemRate,
      amount: calculatedAmount
    }

    try {
      setSaving(true)

      if (item?.itemId) {
        await updateLabourBillItem({
          ...itemData,
          itemId: Number(item.itemId)
        })
      } else {
        await createLabourBillItem(itemData)
      }

      await onSaved?.()

      resetForm()
      onClose()

    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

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

          <div className={styles.header}>
            <div>
              <span className={styles.eyebrow}>
                LABOUR BILLING
              </span>

              <h2>
                {item ? 'Edit Work Item' : 'Add Work Item'}
              </h2>

              <p>
                Add work details to Invoice #{billId}
              </p>
            </div>

            <button
              type="button"
              className={styles.closeButton}
              onClick={handleClose}
              disabled={saving}
            >
              <X size={20} />
            </button>
          </div>

          <div className={styles.body}>

            {error && (
              <div className={styles.error}>
                {error}
              </div>
            )}

            <div className={styles.invoiceBox}>
              <ClipboardList size={19} />

              <div>
                <span>Parent Invoice</span>
                <strong>#{billId}</strong>
              </div>
            </div>

            {/* Work Type */}
            <section className={styles.section}>
              <div className={styles.sectionHeading}>
                <ClipboardList size={18} />
                <h3>Work Information</h3>
              </div>

              <div className={styles.field}>
                <label>Work Type *</label>

                <button
                  type="button"
                  className={styles.selectButton}
                  onClick={() => {
                    setDropdownOpen((previous) => !previous)
                    setNewTypeOpen(false)
                  }}
                >
                  <span>
                    {selectedWorkType?.workTypeName ||
                      'Search or select Work Type'}
                  </span>

                  <Search size={17} />
                </button>

                {dropdownOpen && (
                  <div className={styles.dropdown}>
                    <input
                      autoFocus
                      value={search}
                      onChange={(event) =>
                        setSearch(event.target.value)
                      }
                      placeholder="Search work type..."
                    />

                    <div className={styles.dropdownList}>
                      {loading ? (
                        <span>Loading work types...</span>
                      ) : filteredWorkTypes.length === 0 ? (
                        <span>No work type found.</span>
                      ) : (
                        filteredWorkTypes.map((type) => (
                          <button
                            type="button"
                            key={type.workTypeId}
                            onClick={() => {
                              setWorkTypeId(String(type.workTypeId))
                              setDropdownOpen(false)
                              setSearch('')
                            }}
                          >
                            {type.workTypeName}
                          </button>
                        ))
                      )}
                    </div>

                    {!newTypeOpen ? (
                      <button
                        type="button"
                        className={styles.addTypeButton}
                        onClick={() => setNewTypeOpen(true)}
                      >
                        <Plus size={15} />
                        Add New Work Type
                      </button>
                    ) : (
                      <div className={styles.newTypeBox}>
                        <input
                          value={newTypeName}
                          onChange={(event) =>
                            setNewTypeName(event.target.value)
                          }
                          placeholder="Enter work type name"
                        />

                        <button
                          type="button"
                          onClick={handleCreateWorkType}
                          disabled={saving}
                        >
                          {saving ? 'Saving...' : 'Save'}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Quantity and Rate */}
              <div className={styles.fieldGrid}>
                <div className={styles.field}>
                  <label>Quantity *</label>

                  <input
                    type="number"
                    step="any"
                    value={quantity}
                    placeholder="Enter quantity"
                    onChange={(event) =>
                      setQuantity(event.target.value)
                    }
                    required
                  />
                </div>

                <div className={styles.field}>
                  <label>Rate (₹) *</label>

                  <input
                    type="number"
                    step="any"
                    value={rate}
                    placeholder="Enter rate"
                    onChange={(event) =>
                      setRate(event.target.value)
                    }
                    required
                  />
                </div>
              </div>
            </section>

            {/* Calculated Amount */}
            <div className={styles.totalBox}>
              <div>
                <span>Item Amount</span>
                <small>Quantity × Rate</small>
              </div>

              <strong>
                ₹{finalAmount.toLocaleString('en-IN', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2
                })}
              </strong>
            </div>

            <div className={styles.infoNote}>
              Item will automatically use the parent Labour Bill's
              photo. No separate photo upload is required.
            </div>

          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={handleClose}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className={styles.saveButton}
              disabled={saving}
            >
              {saving ? (
                <>
                  <Loader2 size={16} />
                  Saving...
                </>
              ) : (
                <>
                  <Plus size={16} />
                  {item ? 'Update Item' : 'Save Item'}
                </>
              )}
            </button>
          </div>

        </form>
      </aside>
    </>
  )
}
