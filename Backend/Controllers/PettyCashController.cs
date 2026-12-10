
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
public class PettyCashController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public PettyCashController(IDbConnection db, IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/pettycash
    [HttpGet]
    public async Task<ActionResult<IEnumerable<PettyCashDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("petty_cash.view"))
            return Forbidden("You do not have permission to view petty cash records.");

        var list = await _db.QueryAsync<PettyCashDto>(
            DbFunctions.PettyCashGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/pettycash/get
    [HttpPost("get")]
    public async Task<ActionResult<PettyCashDto>> GetById(
        PettyCashDto dto)
    {
        if (!await HasPermissionAsync("petty_cash.view"))
            return Forbidden("You do not have permission to view petty cash records.");

        if (dto.PettyCashId <= 0)
            return BadRequest(new { message = "Petty cash id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<PettyCashDto>(
            DbFunctions.PettyCashGetById,
            new { p_id = dto.PettyCashId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Petty cash record not found" });

        return Ok(item);
    }

    // POST: api/pettycash/create
    [HttpPost("create")]
    public async Task<ActionResult<PettyCashDto>> Create(
        PettyCashDto dto)
    {
        if (!await HasPermissionAsync("petty_cash.create"))
            return Forbidden("You do not have permission to create petty cash records.");

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.PettyCashCreate,
            new
            {
                p_employee_id = dto.EmployeeId,
                p_credit = dto.Credit,
                p_debit = dto.Debit,
                p_remaining = dto.Remaining
            },
            commandType: CommandType.StoredProcedure);

        dto.PettyCashId = newId;

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "petty_cash",
            recordId: newId,
            recordName: $"PettyCash#{newId}",
            newValues: new { dto.EmployeeId, dto.Credit, dto.Debit, dto.Remaining }
        );

        return Ok(dto);
    }

    // POST: api/pettycash/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(PettyCashDto dto)
    {
        if (!await HasPermissionAsync("petty_cash.update"))
            return Forbidden("You do not have permission to update petty cash records.");

        if (dto.PettyCashId <= 0)
            return BadRequest(new { message = "Petty cash id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<PettyCashDto>(
            DbFunctions.PettyCashGetById,
            new { p_id = dto.PettyCashId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.PettyCashUpdate,
            new
            {
                p_id = dto.PettyCashId,
                p_employee_id = dto.EmployeeId,
                p_credit = dto.Credit,
                p_debit = dto.Debit,
                p_remaining = dto.Remaining
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "petty_cash",
                recordId: dto.PettyCashId,
                recordName: $"PettyCash#{dto.PettyCashId}",
                oldValues: new { old.EmployeeId, old.Credit, old.Debit, old.Remaining },
                newValues: new { dto.EmployeeId, dto.Credit, dto.Debit, dto.Remaining }
            );

        return result switch
        {
            0 => NotFound(new { message = "Petty cash record not found" }),
            _ => NoContent()
        };
    }

    // POST: api/pettycash/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(PettyCashDto dto)
    {
        if (!await HasPermissionAsync("petty_cash.delete"))
            return Forbidden("You do not have permission to delete petty cash records.");

        if (dto.PettyCashId <= 0)
            return BadRequest(new { message = "Petty cash id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<PettyCashDto>(
            DbFunctions.PettyCashGetById,
            new { p_id = dto.PettyCashId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.PettyCashDelete,
            new { p_id = dto.PettyCashId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "petty_cash",
                recordId: dto.PettyCashId,
                recordName: $"PettyCash#{dto.PettyCashId}",
                oldValues: old
            );

        return result switch
        {
            0 => NotFound(new { message = "Petty cash record not found" }),
            -2 => Conflict(new { message = "Cannot delete: petty cash record is in use" }),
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
