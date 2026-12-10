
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
public class SuppliersController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public SuppliersController(IDbConnection db, IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/Suppliers?search=ABC
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search = "")
    {
        if (!await HasPermissionAsync("supplier.view"))
            return Forbidden("You do not have permission to view suppliers.");

        var suppliers = await _db.QueryAsync<SupplierDto>(
            DbFunctions.SupplierGetAll,
            new { p_search = (search ?? "").Trim() }
        );

        return Ok(suppliers);
    }

    // POST: api/Suppliers/get
    [HttpPost("get")]
    public async Task<IActionResult> GetById([FromBody] SupplierDto request)
    {
        if (!await HasPermissionAsync("supplier.view"))
            return Forbidden("You do not have permission to view suppliers.");

        if (request.SupplierId <= 0)
            return BadRequest(new { message = "Valid supplier ID is required." });

        var supplier = await _db.QueryFirstOrDefaultAsync<SupplierDto>(
            DbFunctions.SupplierGetById,
            new { p_id = request.SupplierId }
        );

        if (supplier == null)
            return NotFound("Supplier not found.");

        return Ok(supplier);
    }

    // POST: api/Suppliers/create
    [HttpPost("create")]
    public async Task<IActionResult> Create([FromBody] SupplierDto supplier)
    {
        if (!await HasPermissionAsync("supplier.create"))
            return Forbidden("You do not have permission to create suppliers.");

        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SupplierCreate,
            new
            {
                p_name = supplier.SupplierName,
                p_address = supplier.SupplierAddress,
                p_contact_no = supplier.SupplierContactNo,
                p_gst_no = supplier.GstNo
            }
        );

        if (result == -1)
            return Conflict("Supplier name already exists.");

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "supplier",
            recordId: result,
            recordName: supplier.SupplierName,
            newValues: new
            {
                supplier.SupplierName,
                supplier.SupplierAddress,
                supplier.SupplierContactNo,
                supplier.GstNo
            }
        );

        return Ok(new
        {
            supplier_id = result,
            message = "Supplier created successfully."
        });
    }

    // POST: api/Suppliers/update
    [HttpPost("update")]
    public async Task<IActionResult> Update([FromBody] SupplierDto supplier)
    {
        if (!await HasPermissionAsync("supplier.update"))
            return Forbidden("You do not have permission to update suppliers.");

        if (!ModelState.IsValid)
            return BadRequest(ModelState);

        if (supplier.SupplierId <= 0)
            return BadRequest(new { message = "Valid supplier ID is required." });

        var old = await _db.QueryFirstOrDefaultAsync<SupplierDto>(
            DbFunctions.SupplierGetById,
            new { p_id = supplier.SupplierId }
        );

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SupplierUpdate,
            new
            {
                p_id = supplier.SupplierId,
                p_name = supplier.SupplierName,
                p_address = supplier.SupplierAddress,
                p_contact_no = supplier.SupplierContactNo,
                p_gst_no = supplier.GstNo
            }
        );

        if (result == 0)
            return NotFound("Supplier not found.");

        if (result == -1)
            return Conflict("Supplier name already exists.");

        if (old != null)
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "supplier",
                recordId: supplier.SupplierId,
                recordName: supplier.SupplierName,
                oldValues: new
                {
                    old.SupplierName,
                    old.SupplierAddress,
                    old.SupplierContactNo,
                    old.GstNo
                },
                newValues: new
                {
                    supplier.SupplierName,
                    supplier.SupplierAddress,
                    supplier.SupplierContactNo,
                    supplier.GstNo
                }
            );

        return Ok(new { message = "Supplier updated successfully." });
    }

    // POST: api/Suppliers/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete([FromBody] int id)
    {
        if (!await HasPermissionAsync("supplier.delete"))
            return Forbidden("You do not have permission to delete suppliers.");

        if (id <= 0)
            return BadRequest(new { message = "Valid supplier ID is required." });

        var old = await _db.QueryFirstOrDefaultAsync<SupplierDto>(
            DbFunctions.SupplierGetById,
            new { p_id = id }
        );

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SupplierDelete,
            new { p_id = id }
        );

        if (result == 0)
            return NotFound("Supplier not found.");

        if (result == -2)
            return Conflict("Supplier is in use and cannot be deleted.");

        if (old != null)
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "supplier",
                recordId: id,
                recordName: old.SupplierName,
                oldValues: old
            );

        return Ok(new { message = "Supplier deleted successfully." });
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
