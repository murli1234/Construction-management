
using System.Data;
using System.Text.Json;
using Dapper;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs;
using ProjectAdvertex.DTOs.AuditLogs;

namespace ProjectAdvertex.Repositories;

public class AuditLogsRepository : IAuditLogsRepository
{
    private readonly IDbConnection _connection;

    public AuditLogsRepository(IDbConnection connection)
    {
        _connection = connection;
    }

    public async Task<AuditLogDto?> GetByIdAsync(long id)
    {
        if (_connection.State != ConnectionState.Open)
            _connection.Open();

        var sql = $"SELECT * FROM {DbFunctions.AuditLogGetById}(@p_id)";

        return await _connection.QuerySingleOrDefaultAsync<AuditLogDto>(
            sql,
            new { p_id = id }
        );
    }

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public async Task<(int result, string? error)> RestoreAsync(AuditLogDto log)
    {
        if (string.IsNullOrWhiteSpace(log.OldValues))
            return (0, "No old values found in audit log.");

        try
        {
            var module = (log.Module ?? "").ToLowerInvariant();

            var r = module switch
            {
                "site" => await RestoreSite(log.OldValues),
                "supplier" => await RestoreSupplier(log.OldValues),
                "firm" => await RestoreFirm(log.OldValues),
                "expense_category" => await RestoreExpenseCategory(log.OldValues),
                "work_type" => await RestoreWorkType(log.OldValues),
                "labour" => await RestoreLabour(log.OldValues),
                "employee" => await RestoreEmployee(log.OldValues),
                "attendance" => await RestoreAttendance(log.OldValues),
                "petty_cash" => await RestorePettyCash(log.OldValues),
                "payment_credit" => await RestorePaymentCredit(log.OldValues),
                "labour_bill" => await RestoreLabourBill(log.OldValues),
                "labour_bill_item" => await RestoreLabourBillItem(log.OldValues),
                "expense" => await RestoreExpense(log.OldValues),
                
                _ => -99
            };

            if (r == -99)
                return (0, $"Restore not supported for module '{module}'.");

            if (r == -1)
                return (0, "Record already exists (duplicate name or code).");

            if (r <= 0)
                return (0, "Restore failed.");

            return (r, null);
        }
        catch (Exception ex)
        {
            return (0, ex.Message);
        }
    }

    private async Task<int> RestoreSite(string json)
    {
        var d = JsonSerializer.Deserialize<SiteDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.SiteCreate,
            new { p_name = d.SiteName },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreSupplier(string json)
    {
        var d = JsonSerializer.Deserialize<SupplierDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.SupplierCreate,
            new { p_name = d.SupplierName, p_address = d.SupplierAddress, p_contact_no = d.SupplierContactNo, p_gst_no = d.GstNo },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreFirm(string json)
    {
        var d = JsonSerializer.Deserialize<FirmDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.FirmCreate,
            new { p_name = d.FirmName, p_address = d.FirmAddress, p_contact_no = d.FirmContactNo, p_gst_no = d.GstNo },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreExpenseCategory(string json)
    {
        var d = JsonSerializer.Deserialize<ExpenseCategoryDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseCategoryCreate,
            new { p_name = d.CategoryName },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreWorkType(string json)
    {
        var d = JsonSerializer.Deserialize<WorkTypeDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.WorkTypeCreate,
            new { p_name = d.WorkTypeName },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreLabour(string json)
    {
        var d = JsonSerializer.Deserialize<LabourDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.LabourCreate,
            new { p_labour_name = d.LabourName, p_registration_date = d.RegistrationDate, p_mobile = d.Mobile },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreEmployee(string json)
    {
        var d = JsonSerializer.Deserialize<EmployeeDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeCreate,
            new { p_emp_code = d.EmpCode, p_full_name = d.FullName, p_contact_no = d.ContactNo, p_joining_date = d.JoiningDate, p_bank_account_no = d.BankAccountNo, p_ifsc_code = d.IfscCode, p_passbook_file_url = d.PassbookFileUrl, p_address = d.Address, p_photo_file_url = d.PhotoFileUrl },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreAttendance(string json)
    {
        var d = JsonSerializer.Deserialize<EmployeeAttendanceDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeAttendanceCreate,
            new { p_employee_id = d.EmployeeId, p_attendance_date = d.AttendanceDate, p_status = d.Status },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestorePettyCash(string json)
    {
        var d = JsonSerializer.Deserialize<PettyCashDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.PettyCashCreate,
            new { p_employee_id = d.EmployeeId, p_credit = d.Credit, p_debit = d.Debit, p_remaining = d.Remaining },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestorePaymentCredit(string json)
    {
        var d = JsonSerializer.Deserialize<PaymentCreditDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.PaymentCreditCreate,
            new { p_supplier_id = d.SupplierId, p_credit_date = d.CreditDate, p_amount = d.Amount, p_remark = d.Remark, p_employee_id = d.EmployeeId },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreLabourBill(string json)
    {
        var d = JsonSerializer.Deserialize<LabourBillDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillCreate,
            new { p_bill_date = d.BillDate, p_site_id = d.SiteId, p_labour_id = d.LabourId, p_remark = d.Remark, p_bill_photo_url = d.BillPhotoUrl },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreLabourBillItem(string json)
    {
        var d = JsonSerializer.Deserialize<LabourBillItemDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillItemCreate,
            new { p_bill_id = d.BillId, p_work_type_id = d.WorkTypeId, p_quantity = d.Quantity, p_rate = d.Rate, p_amount = d.Amount },
            commandType: CommandType.StoredProcedure);
    }

    private async Task<int> RestoreExpense(string json)
    {
        var d = JsonSerializer.Deserialize<ExpenseDto>(json, JsonOpts)!;
        return await _connection.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseCreate,
            new { p_expense_date = d.ExpenseDate, p_site_id = d.SiteId, p_category_id = d.CategoryId, p_labour_id = d.LabourId, p_amount = d.Amount, p_remark = d.Remark, p_paid_by_employee_id = d.PaidByEmployeeId },
            commandType: CommandType.StoredProcedure);
    }

    

    public async Task<AuditLogPagedResponseDto> GetAllAsync(
        AuditLogFilterDto filter)
    {
        if (_connection.State != ConnectionState.Open)
            _connection.Open();

        var sql = $"SELECT * FROM {DbFunctions.AuditLogGetAll}(" +
                  "@p_page_number, @p_page_size, @p_user_id, @p_action, " +
                  "@p_module, @p_status, @p_from_date, @p_to_date, @p_search)";

        var parameters = new
        {
            p_page_number = Math.Max(1, filter.PageNumber),
            p_page_size = Math.Clamp(filter.PageSize, 1, 100),
            p_user_id = filter.UserId,
            p_action = filter.Action,
            p_module = filter.Module,
            p_status = filter.Status,

            // Convert Indian local date boundaries to UTC.
            p_from_date = filter.FromDate.HasValue
                ? new DateTimeOffset(
                    DateTime.SpecifyKind(filter.FromDate.Value.Date, DateTimeKind.Unspecified),
                    TimeSpan.FromHours(5.5)
                  ).UtcDateTime
                : (DateTime?)null,

            p_to_date = filter.ToDate.HasValue
                ? new DateTimeOffset(
                    DateTime.SpecifyKind(
                        filter.ToDate.Value.Date.AddDays(1).AddTicks(-1),
                        DateTimeKind.Unspecified
                    ),
                    TimeSpan.FromHours(5.5)
                  ).UtcDateTime
                : (DateTime?)null,

            p_search = filter.Search
        };

        var rows = (await _connection.QueryAsync<AuditLogDto>(
            sql, parameters)).ToList();

        var totalRecords = rows.FirstOrDefault()?.TotalRecords ?? 0;

        return new AuditLogPagedResponseDto
        {
            Items = rows,
            PageNumber = parameters.p_page_number,
            PageSize = parameters.p_page_size,
            TotalRecords = (int)totalRecords,
            TotalPages = (int)Math.Ceiling(
                totalRecords / (double)parameters.p_page_size)
        };
    }
}
