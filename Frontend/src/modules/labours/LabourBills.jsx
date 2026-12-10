
import { useEffect, useMemo, useState } from 'react'

import {
  Search,
  RefreshCw,
  FileText,
  IndianRupee,
  ClipboardList,
  Eye,
  Image as ImageIcon,
  X,
  CalendarDays,
  MapPin,
  Users,
  Plus,
  Pencil,
  Trash2
} from 'lucide-react'

import api from '../../services/api'

import {
  getLabourBills,
  getLabourBillItems,
  getLabourDropdown,
  getSiteDropdown,
  getWorkTypeDropdown,
  updateLabourBill,
  deleteLabourBill,
  deleteLabourBillItem
} from './labourBillingService'

import LabourBillForm from './LabourBillForm'
import LabourBillItemForm from './LabourBillItemForm'

import styles from './LabourBills.module.css'

const formatAmount = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value) || 0)

const formatDate = (value) => {
  if (!value) return '—'

  const parts = String(value).substring(0, 10).split('-')

  if (parts.length !== 3) return '—'

  return `${parts[2]}/${parts[1]}/${parts[0]}`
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
  'Unable to load labour billing data.'

export default function LabourBills() {
  const [bills, setBills] = useState([])
  const [billItems, setBillItems] = useState([])
  const [labours, setLabours] = useState([])
  const [sites, setSites] = useState([])
  const [workTypes, setWorkTypes] = useState([])

  const [search, setSearch] = useState('')
  const [siteFilter, setSiteFilter] = useState('all')

  const [selectedBill, setSelectedBill] = useState(null)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingBill, setEditingBill] = useState(null)

  const [isItemFormOpen, setIsItemFormOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)

  const [deletingItemId, setDeletingItemId] = useState(null)
  const [deletingBillId, setDeletingBillId] = useState(null)

  const [drawerError, setDrawerError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Load all Labour Billing data
  const loadData = async () => {
    try {
      setLoading(true)
      setError('')

      const [
        billsData,
        itemsData,
        laboursData,
        sitesData,
        workTypesData
      ] = await Promise.all([
        getLabourBills(),
        getLabourBillItems(),
        getLabourDropdown(),
        getSiteDropdown(),
        getWorkTypeDropdown()
      ])

      const billList = billsData || []
      const itemList = itemsData || []

      setBills(billList)
      setBillItems(itemList)
      setLabours(laboursData || [])
      setSites(sitesData || [])
      setWorkTypes(workTypesData || [])

      // Keep selected bill synchronized after updates
      setSelectedBill((previous) => {
        if (!previous) return null

        return billList.find(
          (bill) =>
            Number(bill.billId) === Number(previous.billId)
        ) || null
      })

    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  // Labour lookup
  const labourMap = useMemo(
    () =>
      new Map(
        labours.map((labour) => [
          Number(labour.labourId),
          labour.labourName
        ])
      ),
    [labours]
  )

  // Site lookup
  const siteMap = useMemo(
    () =>
      new Map(
        sites.map((site) => [
          Number(site.siteId),
          site.siteName
        ])
      ),
    [sites]
  )

  // Work Type lookup
  const workTypeMap = useMemo(
    () =>
      new Map(
        workTypes.map((workType) => [
          Number(workType.workTypeId),
          workType.workTypeName
        ])
      ),
    [workTypes]
  )

  // Get items belonging only to selected bill
  const getBillItems = (billId) =>
    billItems.filter(
      (item) => Number(item.billId) === Number(billId)
    )

  // Calculate individual bill total
  const getBillTotal = (billId) =>
    getBillItems(billId).reduce(
      (total, item) => total + (Number(item.amount) || 0),
      0
    )

  // Search and site filter
  const filteredBills = useMemo(() => {
    const query = search.trim().toLowerCase()

    return bills.filter((bill) => {
      const labourName =
        labourMap.get(Number(bill.labourId)) || ''

      const siteName =
        siteMap.get(Number(bill.siteId)) || ''

      const matchesSearch =
        !query ||
        [
          bill.billId,
          bill.remark,
          bill.billDate,
          labourName,
          siteName
        ].some((value) =>
          String(value ?? '').toLowerCase().includes(query)
        )

      const matchesSite =
        siteFilter === 'all' ||
        Number(bill.siteId) === Number(siteFilter)

      return matchesSearch && matchesSite
    })
  }, [bills, search, siteFilter, labourMap, siteMap])

  // Grand Total of ALL bills, independent of filters
  const totalAmount = bills.reduce(
    (sum, bill) => sum + getBillTotal(bill.billId),
    0
  )

  const totalItems = billItems.length

  // Close bill details
  const closeDetails = () => {
    setSelectedBill(null)
    setDrawerError('')
  }

  // Main bill form
  const openAddBill = () => {
    setEditingBill(null)
    setIsFormOpen(true)
  }

  const openEditBill = (bill) => {
    setEditingBill(bill)
    setIsFormOpen(true)
  }

  const handleBillSaved = async () => {
    await loadData()
    setIsFormOpen(false)
    setEditingBill(null)
  }

  const handleDeleteBill = async (bill) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete Bill #${bill.billId}?`
    )

    if (!confirmed) return

    try {
      setDeletingBillId(bill.billId)
      setError('')

      await deleteLabourBill(bill.billId)

      if (
        Number(selectedBill?.billId) === Number(bill.billId)
      ) {
        closeDetails()
      }

      await loadData()

    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setDeletingBillId(null)
    }
  }

  // Open Add Item form
  const openAddItem = () => {
    setEditingItem(null)
    setDrawerError('')
    setIsItemFormOpen(true)
  }

  // Open Edit Item form
  const openEditItem = (item) => {
    setEditingItem(item)
    setDrawerError('')
    setIsItemFormOpen(true)
  }

  // Refresh after Add/Edit Item
  const handleItemSaved = async () => {
    await loadData()
  }

  // Close Item Form
  const closeItemForm = () => {
    setIsItemFormOpen(false)
    setEditingItem(null)
  }

  // Delete selected item
  const handleDeleteItem = async (item) => {
    const workTypeName =
      workTypeMap.get(Number(item.workTypeId)) || 'this item'

    const confirmed = window.confirm(
      `Are you sure you want to delete ${workTypeName}?`
    )

    if (!confirmed) return

    try {
      setDeletingItemId(item.itemId)
      setDrawerError('')

      await deleteLabourBillItem(item.itemId)

      await loadData()

    } catch (err) {
      setDrawerError(getErrorMessage(err))
    } finally {
      setDeletingItemId(null)
    }
  }

  return (
    <div className={styles.page}>

      {/* Page Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.breadcrumb}>
            Construction Management / Labour
          </div>

          <h1>Labour Billing</h1>

          <p>
            Manage labour bills, bill items and billing records.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh
          </button>

          <button
            type="button"
            className={styles.addButton}
            onClick={openAddBill}
          >
            <Plus size={17} />
            Add Bill
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className={styles.summaryGrid}>

        <div className={styles.summaryCard}>
          <div className={styles.cardIcon}>
            <FileText size={21} />
          </div>

          <div>
            <span>Total Bills</span>
            <h2>{bills.length}</h2>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.cardIcon} ${styles.amountIcon}`}>
            <IndianRupee size={21} />
          </div>

          <div>
            <span>Grand Total Amount</span>
            <h2>{formatAmount(totalAmount)}</h2>
          </div>
        </div>

        <div className={styles.summaryCard}>
          <div className={`${styles.cardIcon} ${styles.itemsIcon}`}>
            <ClipboardList size={21} />
          </div>

          <div>
            <span>Total Bill Items</span>
            <h2>{totalItems}</h2>
          </div>
        </div>

      </div>

      {/* Billing Records */}
      <div className={styles.contentCard}>

        <div className={styles.contentHeader}>
          <div>
            <h2>Billing Records</h2>
            <p>All registered labour bills</p>
          </div>
        </div>

        {/* Search and Filter */}
        <div className={styles.toolbar}>

          <div className={styles.searchBox}>
            <Search size={17} />

            <input
              type="text"
              placeholder="Search invoice, labour, site..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </div>

          <select
            className={styles.filterSelect}
            value={siteFilter}
            onChange={(event) =>
              setSiteFilter(event.target.value)
            }
          >
            <option value="all">All Sites</option>

            {sites.map((site) => (
              <option
                key={site.siteId}
                value={site.siteId}
              >
                {site.siteName}
              </option>
            ))}
          </select>

          <span className={styles.recordCount}>
            {filteredBills.length} records
          </span>

        </div>

        {/* Page Error */}
        {error && (
          <div className={styles.error}>
            <span>{error}</span>

            <button
              type="button"
              onClick={loadData}
            >
              Retry
            </button>
          </div>
        )}

        {/* Main Billing Table */}
        <div className={styles.tableWrapper}>
          <table className={styles.table}>

            <thead>
              <tr>
                <th>Invoice</th>
                <th>Labour / Site</th>
                <th>Date</th>
                <th>Remark</th>
                <th>Bill Photo</th>
                <th>Bill Item Details</th>
                <th className={styles.amountColumn}>
                  Total Amount
                </th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>

              {loading ? (
                <tr>
                  <td colSpan="8" className={styles.emptyState}>
                    Loading billing records...
                  </td>
                </tr>
              ) : filteredBills.length === 0 ? (
                <tr>
                  <td colSpan="8" className={styles.emptyState}>
                    <FileText size={28} />
                    <strong>No billing records found</strong>
                    <span>
                      Try changing your search or site filter.
                    </span>
                  </td>
                </tr>
              ) : (
                filteredBills.map((bill) => {
                  const itemCount =
                    getBillItems(bill.billId).length

                  const photoUrl = getPhotoUrl(bill.billPhotoUrl)

                  return (
                    <tr key={bill.billId}>

                      <td>
                        <span className={styles.invoiceNumber}>
                          #{bill.billId}
                        </span>
                      </td>

                      <td>
                        <div className={styles.labourCell}>
                          <strong>
                            {labourMap.get(Number(bill.labourId)) || '—'}
                          </strong>

                          <span>
                            {siteMap.get(Number(bill.siteId)) || '—'}
                          </span>
                        </div>
                      </td>

                      <td className={styles.dateCell}>
                        {formatDate(bill.billDate)}
                      </td>

                      <td className={styles.remarkCell}>
                        {bill.remark || '—'}
                      </td>

                      {/* Main Bill Photo */}
                      <td>
                        {photoUrl ? (
                          <a
                            href={photoUrl}
                            target="_blank"
                            rel="noreferrer"
                            title="View bill photo"
                          >
                            <img
                              src={photoUrl}
                              alt={`Bill ${bill.billId}`}
                              style={{
                                width: 55,
                                height: 42,
                                objectFit: 'cover',
                                borderRadius: 7,
                                border: '1px solid #e5eaf0'
                              }}
                            />
                          </a>
                        ) : (
                          <span className={styles.muted}>
                            No photo
                          </span>
                        )}
                      </td>

                      {/* Bill Item Details */}
                      <td>
                        <button
                          type="button"
                          className={styles.detailsButton}
                          onClick={() => {
                            setSelectedBill(bill)
                            setDrawerError('')
                          }}
                        >
                          <Eye size={15} />
                          {itemCount} Items
                        </button>
                      </td>

                      {/* Bill Total */}
                      <td className={styles.amountColumn}>
                        <strong>
                          {formatAmount(getBillTotal(bill.billId))}
                        </strong>
                      </td>

                      {/* Main Bill Actions */}
                      <td>
                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            title="Edit Bill"
                            aria-label="Edit Bill"
                            onClick={() => openEditBill(bill)}
                            className={styles.editAction}
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            title="Delete Bill"
                            aria-label="Delete Bill"
                            disabled={deletingBillId === bill.billId}
                            onClick={() => handleDeleteBill(bill)}
                            className={styles.deleteAction}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>

                    </tr>
                  )
                })
              )}

            </tbody>

          </table>
        </div>

      </div>

      {/* Bill Details Drawer */}
      {selectedBill && (
        <>
          <div
            className={styles.drawerOverlay}
            onClick={closeDetails}
          />

          <aside className={styles.detailDrawer}>

            {/* Drawer Header */}
            <div className={styles.drawerHeader}>
              <div>
                <span className={styles.drawerEyebrow}>
                  BILL INFORMATION
                </span>

                <h2>
                  Invoice #{selectedBill.billId}
                </h2>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={closeDetails}
                aria-label="Close bill details"
              >
                <X size={20} />
              </button>
            </div>

            {/* Bill Information */}
            <div className={styles.drawerInfoGrid}>

              <div className={styles.infoItem}>
                <CalendarDays size={16} />

                <div>
                  <span>Bill Date</span>
                  <strong>
                    {formatDate(selectedBill.billDate)}
                  </strong>
                </div>
              </div>

              <div className={styles.infoItem}>
                <MapPin size={16} />

                <div>
                  <span>Site</span>
                  <strong>
                    {siteMap.get(Number(selectedBill.siteId)) || '—'}
                  </strong>
                </div>
              </div>

              <div className={styles.infoItem}>
                <Users size={16} />

                <div>
                  <span>Labour</span>
                  <strong>
                    {labourMap.get(Number(selectedBill.labourId)) || '—'}
                  </strong>
                </div>
              </div>

            </div>

            {/* Remark */}
            {selectedBill.remark && (
              <div className={styles.remarkBox}>
                <span>Remark</span>
                <p>{selectedBill.remark}</p>
              </div>
            )}

            {/* Main Bill Photo */}
            {selectedBill.billPhotoUrl && (
              <div style={{ padding: '0 26px 20px' }}>
                <div
                  style={{
                    marginBottom: 9,
                    color: '#8993a2',
                    fontSize: 11,
                    fontWeight: 700
                  }}
                >
                  MAIN BILL PHOTO
                </div>

                <a
                  href={getPhotoUrl(selectedBill.billPhotoUrl)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <img
                    src={getPhotoUrl(selectedBill.billPhotoUrl)}
                    alt={`Main bill ${selectedBill.billId}`}
                    style={{
                      width: '100%',
                      maxHeight: 240,
                      objectFit: 'contain',
                      display: 'block',
                      background: '#f8fafc',
                      border: '1px solid #e9edf2',
                      borderRadius: 10
                    }}
                  />
                </a>
              </div>
            )}

            {/* Bill Item Details */}
            <div className={styles.workSection}>

              <div className={styles.workSectionHeader}>
                <div>
                  <h3>Bill Item Details</h3>
                  <p>All items linked to this bill</p>
                </div>

                <span>
                  {getBillItems(selectedBill.billId).length} Items
                </span>
              </div>

              {/* Drawer Error */}
              {drawerError && (
                <div className={styles.error}>
                  <span>{drawerError}</span>

                  <button
                    type="button"
                    onClick={() => setDrawerError('')}
                  >
                    Close
                  </button>
                </div>
              )}

              {/* Add Bill Item */}
              <div style={{ marginBottom: 14 }}>
                <button
                  type="button"
                  className={styles.detailsButton}
                  onClick={openAddItem}
                >
                  <Plus size={15} />
                  Add Bill Item
                </button>
              </div>

              {/* Items Table */}
              <div className={styles.workTableWrapper}>
                <table className={styles.workTable}>

                  <thead>
                    <tr>
                      <th>Work Type</th>
                      <th>Qty</th>
                      <th>Rate</th>
                      <th>Amount</th>
                      <th>Actions</th>
                    </tr>
                  </thead>

                  <tbody>

                    {getBillItems(selectedBill.billId).length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          className={styles.emptyState}
                        >
                          No bill items added yet.
                        </td>
                      </tr>
                    ) : (
                      getBillItems(selectedBill.billId).map((item) => (
                        <tr key={item.itemId}>

                          <td className={styles.workName}>
                            {workTypeMap.get(Number(item.workTypeId)) ||
                              item.workTypeName ||
                              `Work #${item.workTypeId ?? '—'}`}
                          </td>

                          <td>
                            {Number(item.quantity) || 0}
                          </td>

                          <td>
                            {formatAmount(item.rate)}
                          </td>

                          <td className={styles.workAmount}>
                            {formatAmount(item.amount)}
                          </td>

                          <td>
                            <div className={styles.rowActions}>
                              <button
                                type="button"
                                title="Edit Item"
                                aria-label="Edit Item"
                                onClick={() => openEditItem(item)}
                                className={styles.editAction}
                              >
                                <Pencil size={14} />
                              </button>

                              <button
                                type="button"
                                title="Delete Item"
                                aria-label="Delete Item"
                                disabled={deletingItemId === item.itemId}
                                onClick={() => handleDeleteItem(item)}
                                className={styles.deleteAction}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>

                        </tr>
                      ))
                    )}

                  </tbody>

                </table>
              </div>

            </div>

            {/* Selected Bill Total */}
            <div className={styles.drawerFooter}>
              <span>Total Bill Amount</span>

              <strong>
                {formatAmount(getBillTotal(selectedBill.billId))}
              </strong>
            </div>

          </aside>
        </>
      )}

      {/* Add / Edit Main Bill Form */}
      <LabourBillForm
        open={isFormOpen}
        onClose={() => {
          setIsFormOpen(false)
          setEditingBill(null)
        }}
        onSaved={handleBillSaved}
        labours={labours}
        sites={sites}
        bill={editingBill}
      />

      {/* Add / Edit Bill Item Form */}
      <LabourBillItemForm
        open={isItemFormOpen}
        onClose={closeItemForm}
        onSaved={handleItemSaved}
        billId={selectedBill?.billId}
        item={editingItem}
      />

    </div>
  )
}
