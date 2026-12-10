
using System.Data;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs;
using ProjectAdvertex.DTOs.Auth;
using ProjectAdvertex.Services;

namespace ProjectAdvertex.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ExpensesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public ExpensesController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/expenses or api/expenses?search=abc
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ExpenseDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("expense.view"))
            return Forbidden("You do not have permission to view expenses.");

        var list = await _db.QueryAsync<ExpenseDto>(
            DbFunctions.ExpenseGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/expenses/get
    [HttpPost("get")]
    public async Task<ActionResult<ExpenseDto>> GetById(ExpenseDto dto)
    {
        if (!await HasPermissionAsync("expense.view"))
            return Forbidden("You do not have permission to view expenses.");

        if (dto.ExpenseId <= 0)
            return BadRequest(new { message = "Expense id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<ExpenseDto>(
            DbFunctions.ExpenseGetById,
            new { p_id = dto.ExpenseId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Expense not found" });

        return Ok(item);
    }

    // POST: api/expenses/create
    [HttpPost("create")]
    public async Task<ActionResult<ExpenseDto>> Create(ExpenseDto dto)
    {
        if (!await HasPermissionAsync("expense.create"))
            return Forbidden("You do not have permission to create expenses.");

        var remark = string.IsNullOrWhiteSpace(dto.Remark)
            ? null
            : dto.Remark.Trim();

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseCreate,
            new
            {
                p_expense_date = dto.ExpenseDate,
                p_site_id = dto.SiteId,
                p_category_id = dto.CategoryId,
                p_labour_id = dto.LabourId,
                p_amount = dto.Amount,
                p_remark = remark,
                p_paid_by_employee_id = dto.PaidByEmployeeId
            },
            commandType: CommandType.StoredProcedure);

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating expense." });

        dto.ExpenseId = newId;
        dto.Remark = remark;

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "expense",
            recordId: newId,
            recordName: $"Expense#{newId}",
            newValues: new
            {
                dto.ExpenseDate,
                dto.SiteId,
                dto.CategoryId,
                dto.LabourId,
                dto.Amount,
                Remark = remark,
                dto.PaidByEmployeeId
            }
        );

        return Ok(dto);
    }

    // POST: api/expenses/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(ExpenseDto dto)
    {
        if (!await HasPermissionAsync("expense.update"))
            return Forbidden("You do not have permission to update expenses.");

        if (dto.ExpenseId <= 0)
            return BadRequest(new { message = "Expense id is required" });

        var remark = string.IsNullOrWhiteSpace(dto.Remark)
            ? null
            : dto.Remark.Trim();

        var old = await _db.QueryFirstOrDefaultAsync<ExpenseDto>(
            DbFunctions.ExpenseGetById,
            new { p_id = dto.ExpenseId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseUpdate,
            new
            {
                p_id = dto.ExpenseId,
                p_expense_date = dto.ExpenseDate,
                p_site_id = dto.SiteId,
                p_category_id = dto.CategoryId,
                p_labour_id = dto.LabourId,
                p_amount = dto.Amount,
                p_remark = remark,
                p_paid_by_employee_id = dto.PaidByEmployeeId
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "expense",
                recordId: dto.ExpenseId,
                recordName: $"Expense#{dto.ExpenseId}",
                oldValues: new
                {
                    old.ExpenseDate,
                    old.SiteId,
                    old.CategoryId,
                    old.LabourId,
                    old.Amount,
                    old.Remark,
                    old.PaidByEmployeeId
                },
                newValues: new
                {
                    dto.ExpenseDate,
                    dto.SiteId,
                    dto.CategoryId,
                    dto.LabourId,
                    dto.Amount,
                    Remark = remark,
                    dto.PaidByEmployeeId
                }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Expense not found" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating expense" })
        };
    }

    // POST: api/expenses/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(ExpenseDto dto)
    {
        if (!await HasPermissionAsync("expense.delete"))
            return Forbidden("You do not have permission to delete expenses.");

        if (dto.ExpenseId <= 0)
            return BadRequest(new { message = "Expense id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<ExpenseDto>(
            DbFunctions.ExpenseGetById,
            new { p_id = dto.ExpenseId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseDelete,
            new { p_id = dto.ExpenseId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "expense",
                recordId: dto.ExpenseId,
                recordName: $"Expense#{dto.ExpenseId}",
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Expense not found" }),
            -2 => Conflict(new { message = "Cannot delete: this expense is referenced by another record" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting expense" })
        };
    }

    // Permission helpers
    private int? GetActorId()
    {
        return int.TryParse(
            User.FindFirst(AuthClaims.UserId)?.Value,
            out var id)
            ? id
            : null;
    }

    private async Task<bool> HasPermissionAsync(string key)
    {
        var actorId = GetActorId();

        if (actorId == null)
            return false;

        var keys = await _db.QueryAsync<string>(
            DbFunctions.UserPermissionsGet,
            new { p_user_id = actorId.Value },
            commandType: CommandType.StoredProcedure);

        return keys.Contains(key, StringComparer.OrdinalIgnoreCase);
    }

    private ObjectResult Forbidden(string message)
    {
        return StatusCode(403, new { message });
    }
}
