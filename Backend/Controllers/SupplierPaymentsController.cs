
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
public class SupplierPaymentsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public SupplierPaymentsController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/SupplierPayments?search=ABC
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search = "")
    {
        if (!await HasPermissionAsync("supplier_payment.view"))
            return Forbidden("You do not have permission to view supplier payments.");

        var payments = await _db.QueryAsync<SupplierPaymentDto>(
            DbFunctions.SupplierPaymentGetAll,
            new { p_search = (search ?? "").Trim() }
        );

        return Ok(payments);
    }

    // POST: api/SupplierPayments/get
    [HttpPost("get")]
    public async Task<IActionResult> GetById([FromBody] SupplierPaymentDto request)
    {
        if (!await HasPermissionAsync("supplier_payment.view"))
            return Forbidden("You do not have permission to view supplier payments.");

        if (request.PaymentId <= 0)
            return BadRequest(new { message = "Valid payment ID is required." });

        var payment = await _db.QueryFirstOrDefaultAsync<SupplierPaymentDto>(
            DbFunctions.SupplierPaymentGetById,
            new { p_id = request.PaymentId }
        );

        if (payment == null)
            return NotFound("Supplier payment not found.");

        return Ok(payment);
    }

    // POST: api/SupplierPayments/create
    [HttpPost("create")]
    public async Task<IActionResult> Create([FromBody] SupplierPaymentDto payment)
    {
        if (!await HasPermissionAsync("supplier_payment.create"))
            return Forbidden("You do not have permission to create supplier payments.");

        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        if (payment.SupplierId <= 0 || payment.FirmId <= 0)
            return BadRequest(new { message = "Valid supplier and firm are required." });

        if (payment.PaymentDate == default)
            return BadRequest(new { message = "Payment date is required." });

        if (payment.Amount <= 0)
            return BadRequest(new { message = "Payment amount must be greater than zero." });

        var parameters = new DynamicParameters();

        parameters.Add("p_supplier_id", payment.SupplierId);
        parameters.Add("p_payment_date", payment.PaymentDate.Date, DbType.Date);
        parameters.Add("p_amount", payment.Amount);
        parameters.Add("p_firm_id", payment.FirmId);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SupplierPaymentCreate,
            parameters
        );

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "supplier_payment",
            recordId: result,
            recordName: $"Supplier Payment #{result}",
            newValues: new
            {
                payment.SupplierId,
                payment.PaymentDate,
                payment.Amount,
                payment.FirmId
            }
        );

        return Ok(new
        {
            payment_id = result,
            message = "Supplier payment created successfully."
        });
    }

    // POST: api/SupplierPayments/update
    [HttpPost("update")]
    public async Task<IActionResult> Update([FromBody] SupplierPaymentDto payment)
    {
        if (!await HasPermissionAsync("supplier_payment.update"))
            return Forbidden("You do not have permission to update supplier payments.");

        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        if (payment.PaymentId <= 0)
            return BadRequest(new { message = "Valid payment ID is required." });

        if (payment.SupplierId <= 0 || payment.FirmId <= 0)
            return BadRequest(new { message = "Valid supplier and firm are required." });

        if (payment.PaymentDate == default)
            return BadRequest(new { message = "Payment date is required." });

        if (payment.Amount <= 0)
            return BadRequest(new { message = "Payment amount must be greater than zero." });

        var old = await _db.QueryFirstOrDefaultAsync<SupplierPaymentDto>(
            DbFunctions.SupplierPaymentGetById,
            new { p_id = payment.PaymentId }
        );

        if (old == null)
            return NotFound("Supplier payment not found.");

        var parameters = new DynamicParameters();

        parameters.Add("p_id", payment.PaymentId);
        parameters.Add("p_supplier_id", payment.SupplierId);
        parameters.Add("p_payment_date", payment.PaymentDate.Date, DbType.Date);
        parameters.Add("p_amount", payment.Amount);
        parameters.Add("p_firm_id", payment.FirmId);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SupplierPaymentUpdate,
            parameters
        );

        if (result == 0)
            return NotFound("Supplier payment not found.");

        await _auditLogWriter.LogAsync(
            action: "UPDATE",
            module: "supplier_payment",
            recordId: payment.PaymentId,
            recordName: $"Supplier Payment #{payment.PaymentId}",
            oldValues: old,
            newValues: new
            {
                payment.SupplierId,
                payment.PaymentDate,
                payment.Amount,
                payment.FirmId
            }
        );

        return Ok(new { message = "Supplier payment updated successfully." });
    }

    // POST: api/SupplierPayments/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete([FromBody] int id)
    {
        if (!await HasPermissionAsync("supplier_payment.delete"))
            return Forbidden("You do not have permission to delete supplier payments.");

        if (id <= 0)
            return BadRequest(new { message = "Valid payment ID is required." });

        var old = await _db.QueryFirstOrDefaultAsync<SupplierPaymentDto>(
            DbFunctions.SupplierPaymentGetById,
            new { p_id = id }
        );

        if (old == null)
            return NotFound("Supplier payment not found.");

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SupplierPaymentDelete,
            new { p_id = id }
        );

        if (result == 0)
            return NotFound("Supplier payment not found.");

        await _auditLogWriter.LogAsync(
            action: "DELETE",
            module: "supplier_payment",
            recordId: id,
            recordName: $"Supplier Payment #{id}",
            oldValues: old
        );

        return Ok(new { message = "Supplier payment deleted successfully." });
    }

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
