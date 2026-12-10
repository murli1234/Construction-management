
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
public class WorkTypesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public WorkTypesController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/worktypes?search=abc
    [HttpGet]
    public async Task<ActionResult<IEnumerable<WorkTypeDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("work_type.view"))
            return Forbidden("You do not have permission to view work types.");

        var list = await _db.QueryAsync<WorkTypeDto>(
            DbFunctions.WorkTypeGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/worktypes/get
    [HttpPost("get")]
    public async Task<ActionResult<WorkTypeDto>> GetById(WorkTypeDto dto)
    {
        if (!await HasPermissionAsync("work_type.view"))
            return Forbidden("You do not have permission to view work types.");

        if (dto.WorkTypeId <= 0)
            return BadRequest(new { message = "Work type id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<WorkTypeDto>(
            DbFunctions.WorkTypeGetById,
            new { p_id = dto.WorkTypeId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Work type not found" });

        return Ok(item);
    }

    // POST: api/worktypes/create
    [HttpPost("create")]
    public async Task<ActionResult<WorkTypeDto>> Create(WorkTypeDto dto)
    {
        if (!await HasPermissionAsync("work_type.create"))
            return Forbidden("You do not have permission to create work types.");

        var name = (dto.WorkTypeName ?? "").Trim();

        if (name.Length == 0)
            return BadRequest(new { message = "Work type name is required" });

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.WorkTypeCreate,
            new { p_name = name },
            commandType: CommandType.StoredProcedure);

        if (newId == -1)
            return Conflict(new { message = "Work type name already exists" });

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating work type." });

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "work_type",
            recordId: newId,
            recordName: name,
            newValues: new { WorkTypeId = newId, WorkTypeName = name }
        );

        dto.WorkTypeId = newId;
        dto.WorkTypeName = name;

        return Ok(dto);
    }

    // POST: api/worktypes/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(WorkTypeDto dto)
    {
        if (!await HasPermissionAsync("work_type.update"))
            return Forbidden("You do not have permission to update work types.");

        if (dto.WorkTypeId <= 0)
            return BadRequest(new { message = "Work type id is required" });

        var name = (dto.WorkTypeName ?? "").Trim();

        if (name.Length == 0)
            return BadRequest(new { message = "Work type name is required" });

        var old = await _db.QueryFirstOrDefaultAsync<WorkTypeDto>(
            DbFunctions.WorkTypeGetById,
            new { p_id = dto.WorkTypeId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.WorkTypeUpdate,
            new { p_id = dto.WorkTypeId, p_name = name },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "work_type",
                recordId: dto.WorkTypeId,
                recordName: name,
                oldValues: new { old.WorkTypeName },
                newValues: new { WorkTypeName = name }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Work type not found" }),
            -1 => Conflict(new { message = "Work type name already exists" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating work type." })
        };
    }

    // POST: api/worktypes/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(WorkTypeDto dto)
    {
        if (!await HasPermissionAsync("work_type.delete"))
            return Forbidden("You do not have permission to delete work types.");

        if (dto.WorkTypeId <= 0)
            return BadRequest(new { message = "Work type id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<WorkTypeDto>(
            DbFunctions.WorkTypeGetById,
            new { p_id = dto.WorkTypeId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.WorkTypeDelete,
            new { p_id = dto.WorkTypeId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "work_type",
                recordId: dto.WorkTypeId,
                recordName: old.WorkTypeName,
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Work type not found" }),
            -2 => Conflict(new { message = "Cannot delete: this work type is used in labour bill items" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting work type." })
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
