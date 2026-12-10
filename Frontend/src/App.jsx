
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'

import Sidebar from './components/layout/Sidebar/Sidebar'
import Topbar from './components/layout/Topbar/Topbar'

import EmployeeList from './modules/employees/EmployeeList'
import EmployeeProfile from './modules/employees/EmployeeProfile'
import Expenses from './modules/expenses/Expenses'
import Permissions from './modules/permissions/Permissions'
import Login from './modules/auth/Login'
import SiteList from './modules/sites/SiteList'
import FirmList from './modules/firms/FirmList'
import LabourList from './modules/labours/LabourList'
import LabourAmounts from './modules/labours/LabourAmounts'
import LabourBills from './modules/labours/LabourBills'
import SupplierPayments from './modules/supplierPayments/SupplierPayments'
import PaymentCredits from './modules/paymentCredits/PaymentCredits'
import PettyCash from './modules/pettyCash/PettyCash'
import AuditLog from './modules/Auditlog/AuditLog'


import './App.css'

function App() {
  const location = useLocation()

  const token = sessionStorage.getItem('authToken')

  let user = {}

  try {
    user = JSON.parse(sessionStorage.getItem('authUser') || '{}')
  } catch {
    user = {}
  }

  const isLoginPage = location.pathname === '/login'
  const isAuthenticated = Boolean(token)
  const mustChangePassword = user.mustChangePassword === true

  // Login page handling
  if (isLoginPage) {
    if (isAuthenticated && !mustChangePassword) {
      return <Navigate to="/" replace />
    }

    return <Login />
  }

  // Protect all application routes
  if (!isAuthenticated || mustChangePassword) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="app-layout">
      <Sidebar />

      <div className="main-wrapper">
        <Topbar />

        <main className="main-content">
          <Routes>
            <Route
              path="/"
              element={
                <div className="page-header">
                  <div>
                    <span className="page-label">
                      CONSTRUCTION OVERVIEW
                    </span>

                    <h1>Welcome to Construction</h1>

                    <p>
                      Manage your construction operations efficiently.
                    </p>
                  </div>
                </div>
              }
            />
            

<Route path="/petty-cash" element={<PettyCash />} />
            <Route
  path="/payment-credits"
  element={<PaymentCredits />}
/>

            <Route
  path="/supplier-payments"
  element={<SupplierPayments />}
/>
            <Route
  path="/labour-billing"
  element={<LabourBills />}
/>

            <Route
              path="/employees"
              element={<EmployeeList />}
            />
            <Route
  path="/expenses"
  element={<Expenses />}
/>

            <Route
              path="/labours"
              element={<LabourList />}
            />

            <Route
              path="/labour-amounts"
              element={<LabourAmounts />}
            />

            <Route
              path="/sites"
              element={<SiteList />}
            />

            <Route
              path="/firms"
              element={<FirmList />}
            />

            <Route
              path="/employees/:employeeId"
              element={<EmployeeProfile />}
            />

            <Route
              path="/permissions"
              element={<Permissions />}
            />
<Route
              path="/audit-log"
              element={<AuditLog />}
            />

            <Route
              path="*"
              element={<Navigate to="/" replace />}
            />
          </Routes>
        </main>
      </div>
    </div>
  )
}

export default App
