
import { useEffect, useState } from 'react'
import {
  Search,
  RefreshCw,
  Users,
  IndianRupee
} from 'lucide-react'

import { getLabourAmountsData } from './labourAmountsService'
import { buildLabourAmountsSummary } from './labourAmountsUtils'
import styles from './LabourAmounts.module.css'

const formatAmount = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(amount) || 0)

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  'Unable to load labour amounts.'

export default function LabourAmounts() {
  const [labours, setLabours] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadData = async () => {
    try {
      setLoading(true)
      setError('')

      const data = await getLabourAmountsData()

      const summary = buildLabourAmountsSummary({
        labours: data.labours,
  bills: data.bills,
  billItems: data.billItems,
  expenses: data.expenses
      })

      setLabours(summary)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const filteredLabours = labours.filter((labour) => {
    const searchText = search.trim().toLowerCase()

    return (
      !searchText ||
      (labour.labourName || '').toLowerCase().includes(searchText)
    )
  })

  const totalBill = filteredLabours.reduce(
    (sum, labour) => sum + labour.totalBillAmount, 0
  )

  const totalPaid = filteredLabours.reduce(
    (sum, labour) => sum + labour.totalPaidAmount, 0
  )

  const totalRemaining = filteredLabours.reduce(
    (sum, labour) => sum + labour.remainingAmount, 0
  )

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1>Labour Amounts</h1>
          <p>Labour-wise bill and payment summary.</p>
        </div>

        <button
          type="button"
          className={styles.refreshButton}
          onClick={loadData}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className={styles.summaryCard}>
        <div className={styles.summaryIcon}>
          <IndianRupee size={22} />
        </div>
        <div>
          <span>Total Bill Amount</span>
          <h2>{formatAmount(totalBill)}</h2>
        </div>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchBox}>
          <Search size={17} />
          <input
            type="text"
            placeholder="Search labour name..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <span className={styles.recordCount}>
          {filteredLabours.length} Labours
        </span>
      </div>

      {error && (
        <div className={styles.error}>
          {error}
          <button type="button" onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Labour Name</th>
              <th className={styles.amountColumn}>Total Bill</th>
              <th className={styles.amountColumn}>Total Paid</th>
              <th className={styles.amountColumn}>Remaining Amount</th>
              <th>Payment Status</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="5" className={styles.emptyState}>
                  Loading labour amounts...
                </td>
              </tr>
            ) : filteredLabours.length === 0 ? (
              <tr>
                <td colSpan="5" className={styles.emptyState}>
                  <Users size={22} />
                  <span>No labour records found.</span>
                </td>
              </tr>
            ) : (
              filteredLabours.map((labour) => (
                <tr key={labour.labourId}>
                  <td className={styles.labourName}>
                    {labour.labourName || '—'}
                  </td>

                  <td className={styles.amountColumn}>
                    {formatAmount(labour.totalBillAmount)}
                  </td>

                  <td className={styles.amountColumn}>
                    {formatAmount(labour.totalPaidAmount)}
                  </td>

                  <td className={styles.amountColumn}>
                    {formatAmount(labour.remainingAmount)}
                  </td>

                  <td>
                    <span
                      className={`${styles.status} ${
                        styles[labour.paymentStatus.toLowerCase()]
                      }`}
                    >
                      {labour.paymentStatus}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {!loading && filteredLabours.length > 0 && (
            <tfoot>
              <tr>
                <td>Total</td>
                <td className={styles.amountColumn}>
                  {formatAmount(totalBill)}
                </td>
                <td className={styles.amountColumn}>
                  {formatAmount(totalPaid)}
                </td>
                <td className={styles.amountColumn}>
                  {formatAmount(totalRemaining)}
                </td>
                <td>—</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  )
}
