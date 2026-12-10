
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
public class LabourBillsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public LabourBillsController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/labourbills?search=abc
    [HttpGet]
    public async Task<ActionResult<IEnumerable<LabourBillDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("labour_bill.view"))
            return Forbidden("You do not have permission to view labour bills.");

        var list = await _db.QueryAsync<LabourBillDto>(
            DbFunctions.LabourBillGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/labourbills/get
    [HttpPost("get")]
    public async Task<ActionResult<LabourBillDto>> GetById(
        LabourBillDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.view"))
            return Forbidden("You do not have permission to view labour bills.");

        if (dto.BillId <= 0)
            return BadRequest(new { message = "Bill id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<LabourBillDto>(
            DbFunctions.LabourBillGetById,
            new { p_id = dto.BillId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Labour bill not found" });

        return Ok(item);
    }

    // POST: api/labourbills/create
    [HttpPost("create")]
    public async Task<ActionResult<LabourBillDto>> Create(
        LabourBillDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.create"))
            return Forbidden("You do not have permission to create labour bills.");

        var remark = Clean(dto.Remark);
        var photoUrl = Clean(dto.BillPhotoUrl);

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillCreate,
            new
            {
                p_bill_date = dto.BillDate,
                p_site_id = dto.SiteId,
                p_labour_id = dto.LabourId,
                p_remark = remark,
                p_bill_photo_url = photoUrl
            },
            commandType: CommandType.StoredProcedure);

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating labour bill." });

        dto.BillId = newId;
        dto.Remark = remark;
        dto.BillPhotoUrl = photoUrl;

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "labour_bill",
            recordId: newId,
            recordName: $"Bill#{newId}",
            newValues: new
            {
                dto.BillDate,
                dto.SiteId,
                dto.LabourId,
                Remark = remark
            }
        );

        return Ok(dto);
    }

    // POST: api/labourbills/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(LabourBillDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.update"))
            return Forbidden("You do not have permission to update labour bills.");

        if (dto.BillId <= 0)
            return BadRequest(new { message = "Bill id is required" });

        var remark = Clean(dto.Remark);
        var photoUrl = Clean(dto.BillPhotoUrl);

        var old = await _db.QueryFirstOrDefaultAsync<LabourBillDto>(
            DbFunctions.LabourBillGetById,
            new { p_id = dto.BillId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillUpdate,
            new
            {
                p_id = dto.BillId,
                p_bill_date = dto.BillDate,
                p_site_id = dto.SiteId,
                p_labour_id = dto.LabourId,
                p_remark = remark,
                p_bill_photo_url = photoUrl
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "labour_bill",
                recordId: dto.BillId,
                recordName: $"Bill#{dto.BillId}",
                oldValues: new
                {
                    old.BillDate,
                    old.SiteId,
                    old.LabourId,
                    old.Remark
                },
                newValues: new
                {
                    dto.BillDate,
                    dto.SiteId,
                    dto.LabourId,
                    Remark = remark
                }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Labour bill not found" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating labour bill." })
        };
    }

    // POST: api/labourbills/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(LabourBillDto dto)
    {
        if (!await HasPermissionAsync("labour_bill.delete"))
            return Forbidden("You do not have permission to delete labour bills.");

        if (dto.BillId <= 0)
            return BadRequest(new { message = "Bill id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<LabourBillDto>(
            DbFunctions.LabourBillGetById,
            new { p_id = dto.BillId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourBillDelete,
            new { p_id = dto.BillId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "labour_bill",
                recordId: dto.BillId,
                recordName: $"Bill#{dto.BillId}",
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Labour bill not found" }),
            -2 => Conflict(new { message = "Cannot delete: delete the bill items first" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting labour bill." })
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
