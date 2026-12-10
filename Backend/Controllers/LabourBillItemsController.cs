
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
public class LabourBillItemsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public LabourBillItemsController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/labourbillitems?search=Painting
    [HttpGet]
    public async Task<ActionResult<IEnumerable<LabourBillItemDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("labour_bill.view"))
            return Forbidden("You do not have permission to view labour bills.");

        var list = await _db.QueryAsync<LabourBillItemDto>(
            DbFunctions.LabourBillItemGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/labourbillitems/get
    [HttpPost("get")]
    public async Task<ActionResult<LabourBillItemDto>> GetById(
        LabourBillItemDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.view"))
            return Forbidden("You do not have permission to view labour bills.");

        if (dto.ItemId <= 0)
            return BadRequest(new { message = "Item id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<LabourBillItemDto>(
            DbFunctions.LabourBillItemGetById,
            new { p_id = dto.ItemId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Labour bill item not found" });

        return Ok(item);
    }

    // POST: api/labourbillitems/create
    [HttpPost("create")]
    public async Task<ActionResult<LabourBillItemDto>> Create(
        LabourBillItemDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.create"))
            return Forbidden("You do not have permission to create labour bill items.");

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillItemCreate,
            new
            {
                p_bill_id = dto.BillId,
                p_work_type_id = dto.WorkTypeId,
                p_quantity = dto.Quantity,
                p_rate = dto.Rate,
                p_amount = dto.Amount
            },
            commandType: CommandType.StoredProcedure);

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating labour bill item." });

        dto.ItemId = newId;

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "labour_bill_item",
            recordId: newId,
            recordName: $"BillItem#{newId}",
            newValues: new
            {
                dto.BillId,
                dto.WorkTypeId,
                dto.Quantity,
                dto.Rate,
                dto.Amount
            }
        );

        return Ok(dto);
    }

    // POST: api/labourbillitems/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(LabourBillItemDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.update"))
            return Forbidden("You do not have permission to update labour bill items.");

        if (dto.ItemId <= 0)
            return BadRequest(new { message = "Item id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<LabourBillItemDto>(
            DbFunctions.LabourBillItemGetById,
            new { p_id = dto.ItemId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillItemUpdate,
            new
            {
                p_id = dto.ItemId,
                p_bill_id = dto.BillId,
                p_work_type_id = dto.WorkTypeId,
                p_quantity = dto.Quantity,
                p_rate = dto.Rate,
                p_amount = dto.Amount
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "labour_bill_item",
                recordId: dto.ItemId,
                recordName: $"BillItem#{dto.ItemId}",
                oldValues: new
                {
                    old.BillId,
                    old.WorkTypeId,
                    old.Quantity,
                    old.Rate,
                    old.Amount
                },
                newValues: new
                {
                    dto.BillId,
                    dto.WorkTypeId,
                    dto.Quantity,
                    dto.Rate,
                    dto.Amount
                }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Labour bill item not found" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating labour bill item." })
        };
    }

    // POST: api/labourbillitems/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(LabourBillItemDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.delete"))
            return Forbidden("You do not have permission to delete labour bill items.");

        if (dto.ItemId <= 0)
            return BadRequest(new { message = "Item id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<LabourBillItemDto>(
            DbFunctions.LabourBillItemGetById,
            new { p_id = dto.ItemId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillItemDelete,
            new { p_id = dto.ItemId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "labour_bill_item",
                recordId: dto.ItemId,
                recordName: $"BillItem#{dto.ItemId}",
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Labour bill item not found" }),
            -2 => Conflict(new { message = "Cannot delete: this bill item is in use" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting labour bill item." })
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
