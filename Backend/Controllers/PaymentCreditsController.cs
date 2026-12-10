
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
public class PaymentCreditsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public PaymentCreditsController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/paymentcredits
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PaymentCreditDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("payment_credit.view"))
            return Forbidden("You do not have permission to view payment credits.");

        var list = await _db.QueryAsync<PaymentCreditDto>(
            DbFunctions.PaymentCreditGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/paymentcredits/get
    [HttpPost("get")]
    public async Task<ActionResult<PaymentCreditDto>> GetById(
        PaymentCreditDto dto)
    {
        if (!await HasPermissionAsync("payment_credit.view"))
            return Forbidden("You do not have permission to view payment credits.");

        if (dto.CreditId <= 0)
            return BadRequest(new { message = "Credit id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<PaymentCreditDto>(
            DbFunctions.PaymentCreditGetById,
            new { p_id = dto.CreditId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Payment credit not found" });

        return Ok(item);
    }

    // POST: api/paymentcredits/create
    [HttpPost("create")]
    public async Task<ActionResult<PaymentCreditDto>> Create(
        PaymentCreditDto dto)
    {
        if (!await HasPermissionAsync("payment_credit.create"))
            return Forbidden("You do not have permission to create payment credits.");

        var remark = Clean(dto.Remark);

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.PaymentCreditCreate,
            new
            {
                p_supplier_id = dto.SupplierId,
                p_credit_date = dto.CreditDate,
                p_amount = dto.Amount,
                p_remark = remark,
                p_employee_id = dto.EmployeeId
            },
            commandType: CommandType.StoredProcedure);

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating payment credit." });

        dto.CreditId = newId;
        dto.Remark = remark;

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "payment_credit",
            recordId: newId,
            recordName: $"Credit#{newId}",
            newValues: new
            {
                dto.SupplierId,
                dto.CreditDate,
                dto.Amount,
                Remark = remark,
                dto.EmployeeId
            }
        );

        return Ok(dto);
    }

    // POST: api/paymentcredits/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(PaymentCreditDto dto)
    {
        if (!await HasPermissionAsync("payment_credit.update"))
            return Forbidden("You do not have permission to update payment credits.");

        if (dto.CreditId <= 0)
            return BadRequest(new { message = "Credit id is required" });

        var remark = Clean(dto.Remark);

        var old = await _db.QueryFirstOrDefaultAsync<PaymentCreditDto>(
            DbFunctions.PaymentCreditGetById,
            new { p_id = dto.CreditId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.PaymentCreditUpdate,
            new
            {
                p_id = dto.CreditId,
                p_supplier_id = dto.SupplierId,
                p_credit_date = dto.CreditDate,
                p_amount = dto.Amount,
                p_remark = remark,
                p_employee_id = dto.EmployeeId
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "payment_credit",
                recordId: dto.CreditId,
                recordName: $"Credit#{dto.CreditId}",
                oldValues: new
                {
                    old.SupplierId,
                    old.CreditDate,
                    old.Amount,
                    old.Remark,
                    old.EmployeeId
                },
                newValues: new
                {
                    dto.SupplierId,
                    dto.CreditDate,
                    dto.Amount,
                    Remark = remark,
                    dto.EmployeeId
                }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Payment credit not found" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating payment credit." })
        };
    }

    // POST: api/paymentcredits/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(PaymentCreditDto dto)
    {
        if (!await HasPermissionAsync("payment_credit.delete"))
            return Forbidden("You do not have permission to delete payment credits.");

        if (dto.CreditId <= 0)
            return BadRequest(new { message = "Credit id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<PaymentCreditDto>(
            DbFunctions.PaymentCreditGetById,
            new { p_id = dto.CreditId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.PaymentCreditDelete,
            new { p_id = dto.CreditId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "payment_credit",
                recordId: dto.CreditId,
                recordName: $"Credit#{dto.CreditId}",
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Payment credit not found" }),
            -2 => Conflict(new { message = "Cannot delete: this payment credit is in use" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting payment credit." })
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

    private static string? Clean(string? value)
    {
        return string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
