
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
public class FirmsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public FirmsController(IDbConnection db, IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/firms
    [HttpGet]
    public async Task<ActionResult<IEnumerable<FirmDto>>> GetAll([FromQuery] string? search)
    {
        if (!await HasPermissionAsync("firm.view"))
            return Forbidden("You do not have permission to view firms.");

        var list = await _db.QueryAsync<FirmDto>(
            DbFunctions.FirmGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/firms/get
    [HttpPost("get")]
    public async Task<ActionResult<FirmDto>> GetById(FirmDto dto)
    {
        if (!await HasPermissionAsync("firm.view"))
            return Forbidden("You do not have permission to view firms.");

        if (dto.FirmId <= 0)
            return BadRequest(new { message = "Firm id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<FirmDto>(
            DbFunctions.FirmGetById,
            new { p_id = dto.FirmId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Firm not found" });

        return Ok(item);
    }

    // POST: api/firms/create
    [HttpPost("create")]
    public async Task<ActionResult<FirmDto>> Create(FirmDto dto)
    {
        if (!await HasPermissionAsync("firm.create"))
            return Forbidden("You do not have permission to create firms.");

        var name = (dto.FirmName ?? "").Trim();
        var address = string.IsNullOrWhiteSpace(dto.FirmAddress) ? null : dto.FirmAddress.Trim();
        var contact = string.IsNullOrWhiteSpace(dto.FirmContactNo) ? null : dto.FirmContactNo.Trim();
        var gst = string.IsNullOrWhiteSpace(dto.GstNo) ? null : dto.GstNo.Trim().ToUpper();

        if (name.Length == 0)
            return BadRequest(new { message = "Firm name is required" });

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.FirmCreate,
            new { p_name = name, p_address = address, p_contact_no = contact, p_gst_no = gst },
            commandType: CommandType.StoredProcedure);

        if (newId == -1)
            return Conflict(new { message = "Firm already exists" });
        if (newId == -3)
            return Conflict(new { message = "GST number already exists" });

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "firm",
            recordId: newId,
            recordName: name,
            newValues: new { FirmName = name, FirmAddress = address, FirmContactNo = contact, GstNo = gst }
        );

        dto.FirmId = newId;
        dto.FirmName = name;
        dto.FirmAddress = address;
        dto.FirmContactNo = contact;
        dto.GstNo = gst;

        return Ok(dto);
    }

    // POST: api/firms/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(FirmDto dto)
    {
        if (!await HasPermissionAsync("firm.update"))
            return Forbidden("You do not have permission to update firms.");

        if (dto.FirmId <= 0)
            return BadRequest(new { message = "Firm id is required" });

        var name = (dto.FirmName ?? "").Trim();
        var address = string.IsNullOrWhiteSpace(dto.FirmAddress) ? null : dto.FirmAddress.Trim();
        var contact = string.IsNullOrWhiteSpace(dto.FirmContactNo) ? null : dto.FirmContactNo.Trim();
        var gst = string.IsNullOrWhiteSpace(dto.GstNo) ? null : dto.GstNo.Trim().ToUpper();

        if (name.Length == 0)
            return BadRequest(new { message = "Firm name is required" });

        var old = await _db.QueryFirstOrDefaultAsync<FirmDto>(
            DbFunctions.FirmGetById,
            new { p_id = dto.FirmId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.FirmUpdate,
            new { p_id = dto.FirmId, p_name = name, p_address = address, p_contact_no = contact, p_gst_no = gst },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "firm",
                recordId: dto.FirmId,
                recordName: name,
                oldValues: new { old.FirmName, old.FirmAddress, old.FirmContactNo, old.GstNo },
                newValues: new { FirmName = name, FirmAddress = address, FirmContactNo = contact, GstNo = gst }
            );

        return result switch
        {
            0 => NotFound(new { message = "Firm not found" }),
            -1 => Conflict(new { message = "Firm name already exists" }),
            -3 => Conflict(new { message = "GST number already exists" }),
            _ => NoContent()
        };
    }

    // POST: api/firms/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(FirmDto dto)
    {
        if (!await HasPermissionAsync("firm.delete"))
            return Forbidden("You do not have permission to delete firms.");

        if (dto.FirmId <= 0)
            return BadRequest(new { message = "Firm id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<FirmDto>(
            DbFunctions.FirmGetById,
            new { p_id = dto.FirmId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.FirmDelete,
            new { p_id = dto.FirmId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "firm",
                recordId: dto.FirmId,
                recordName: old.FirmName,
                oldValues: old
            );

        return result switch
        {
            0 => NotFound(new { message = "Firm not found" }),
            -2 => Conflict(new { message = "Cannot delete: this firm is used in supplier payments" }),
            _ => NoContent()
        };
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
