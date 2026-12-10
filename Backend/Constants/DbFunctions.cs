namespace ProjectAdvertex.Constants;

public static class DbFunctions
{
    // Supplier
    public const string SupplierGetAll = "fn_supplier_get_all";
    public const string SupplierGetById = "fn_supplier_get_by_id";
    public const string SupplierCreate = "fn_supplier_create";
    public const string SupplierUpdate = "fn_supplier_update";
    public const string SupplierDelete = "fn_supplier_delete";
    // Firm
    public const string FirmGetAll = "fn_firm_get_all";
    public const string FirmGetById = "fn_firm_get_by_id";
    public const string FirmCreate = "fn_firm_create";
    public const string FirmUpdate = "fn_firm_update";
    public const string FirmDelete = "fn_firm_delete";
    // Site
    public const string SiteGetAll = "fn_site_get_all";
    public const string SiteGetById = "fn_site_get_by_id";
    public const string SiteCreate = "fn_site_create";
    public const string SiteUpdate = "fn_site_update";
    public const string SiteDelete = "fn_site_delete";
    // Expense Category
    public const string ExpenseCategoryGetAll = "fn_expense_category_get_all";
    public const string ExpenseCategoryGetById = "fn_expense_category_get_by_id";
    public const string ExpenseCategoryCreate = "fn_expense_category_create";
    public const string ExpenseCategoryUpdate = "fn_expense_category_update";
    public const string ExpenseCategoryDelete = "fn_expense_category_delete";
    // Work Type
    public const string WorkTypeGetAll = "fn_work_type_get_all";
    public const string WorkTypeGetById = "fn_work_type_get_by_id";
    public const string WorkTypeCreate = "fn_work_type_create";
    public const string WorkTypeUpdate = "fn_work_type_update";
    public const string WorkTypeDelete = "fn_work_type_delete";
    // Expense
    public const string ExpenseGetAll = "fn_expense_get_all";
    public const string ExpenseGetById = "fn_expense_get_by_id";
    public const string ExpenseCreate = "fn_expense_create";
    public const string ExpenseUpdate = "fn_expense_update";
    public const string ExpenseDelete = "fn_expense_delete";
    // Employee
    public const string EmployeeGetAll = "fn_employee_get_all";
    public const string EmployeeGetById = "fn_employee_get_by_id";
    public const string EmployeeCreate = "fn_employee_create";
    public const string EmployeeUpdate = "fn_employee_update";
    public const string EmployeeDelete = "fn_employee_delete";
    // Labour
    public const string LabourGetAll = "fn_labour_get_all";
    public const string LabourGetById = "fn_labour_get_by_id";
    public const string LabourCreate = "fn_labour_create";
    public const string LabourUpdate = "fn_labour_update";
    public const string LabourDelete = "fn_labour_delete";
    // Employee Attendance
    public const string EmployeeAttendanceGetAll = "fn_employee_attendance_get_all";
    public const string EmployeeAttendanceGetById = "fn_employee_attendance_get_by_id";
    public const string EmployeeAttendanceCreate = "fn_employee_attendance_create";
    public const string EmployeeAttendanceUpdate = "fn_employee_attendance_update";
    public const string EmployeeAttendanceDelete = "fn_employee_attendance_delete";
    // Petty Cash
    public const string PettyCashGetAll = "fn_petty_cash_get_all";
    public const string PettyCashGetById = "fn_petty_cash_get_by_id";
    public const string PettyCashCreate = "fn_petty_cash_create";
    public const string PettyCashUpdate = "fn_petty_cash_update";
    public const string PettyCashDelete = "fn_petty_cash_delete";
    // Payment Credit
    public const string PaymentCreditGetAll = "fn_payment_credit_get_all";
    public const string PaymentCreditGetById = "fn_payment_credit_get_by_id";
    public const string PaymentCreditCreate = "fn_payment_credit_create";
    public const string PaymentCreditUpdate = "fn_payment_credit_update";
    public const string PaymentCreditDelete = "fn_payment_credit_delete";
    // Labour Bill
    public const string LabourBillGetAll = "fn_labour_bill_get_all";
    public const string LabourBillGetById = "fn_labour_bill_get_by_id";
    public const string LabourBillCreate = "fn_labour_bill_create";
    public const string LabourBillUpdate = "fn_labour_bill_update";
    public const string LabourBillDelete = "fn_labour_bill_delete";
    // Labour Bill Item
    public const string LabourBillItemGetAll = "fn_labour_bill_item_get_all";
    public const string LabourBillItemGetById = "fn_labour_bill_item_get_by_id";
    public const string LabourBillItemCreate = "fn_labour_bill_item_create";
    public const string LabourBillItemUpdate = "fn_labour_bill_item_update";
    public const string LabourBillItemDelete = "fn_labour_bill_item_delete";
    // Auth
    public const string UserCount = "fn_user_count";
    public const string UserRegisterFirst = "fn_user_register_first";
    public const string UserGetByLogin = "fn_user_get_by_login";
    public const string UserGetById = "fn_user_get_by_id";
    public const string UserGetByEmail = "fn_user_get_by_email";
    public const string UserLoginFailed = "fn_user_login_failed";
    public const string UserLoginSuccess = "fn_user_login_success";
    public const string UserSessionCheck = "fn_user_session_check";
    public const string UserPermissionsGet = "fn_user_permissions_get";
    public const string UserChangePassword = "fn_user_change_password";
    public const string ResetTokenCreate = "fn_reset_token_create";
    public const string ResetPassword = "fn_reset_password";
    public const string UserAdminResetPassword = "fn_user_admin_reset_password";
    // User Permissions
    public const string UserPermissionsGetAll = "fn_user_permissions_get_all";
    public const string UserPermissionSet = "fn_user_permission_set";
    // User create
    public const string UserCreate = "fn_user_create";
    // Get all permissions
    public const string PermissionGetAll = "fn_permission_get_all";
    // Audit log
    public const string AuditLogGetById = "fn_audit_log_get_by_id";
    public const string AuditLogAdd = "fn_audit_log_add";
    public const string AuditLogGetAll = "fn_audit_log_get_all";
    // Employee-wise permission
    public const string EmployeeAccountsGetAll = "fn_employee_accounts_get_all";
    public const string EmployeePermissionsGet = "fn_employee_permissions_get";
    public const string EmployeePermissionsSave = "fn_employee_permissions_save";
    public const string EmployeePermissionsRemove = "fn_employee_permissions_remove";
    // Supplier Payment
    public const string SupplierPaymentGetAll = "fn_supplier_payment_get_all";
    public const string SupplierPaymentGetById = "fn_supplier_payment_get_by_id";
    public const string SupplierPaymentCreate = "fn_supplier_payment_create";
    public const string SupplierPaymentUpdate = "fn_supplier_payment_update";
    public const string SupplierPaymentDelete = "fn_supplier_payment_delete";
}
