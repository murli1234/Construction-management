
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
public class SitesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public SitesController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/sites
    [HttpGet]
    public async Task<ActionResult<IEnumerable<SiteDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("site.view"))
            return Forbidden("You do not have permission to view sites.");

        var list = await _db.QueryAsync<SiteDto>(
            DbFunctions.SiteGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/sites/get
    [HttpPost("get")]
    public async Task<ActionResult<SiteDto>> GetById(SiteDto dto)
    {
        if (!await HasPermissionAsync("site.view"))
            return Forbidden("You do not have permission to view sites.");

        if (dto.SiteId <= 0)
            return BadRequest(new { message = "Site id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<SiteDto>(
            DbFunctions.SiteGetById,
            new { p_id = dto.SiteId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Site not found" });

        return Ok(item);
    }

    // POST: api/sites/create
    [HttpPost("create")]
    public async Task<ActionResult<SiteDto>> Create(SiteDto dto)
    {
        if (!await HasPermissionAsync("site.create"))
            return Forbidden("You do not have permission to create sites.");

        var name = (dto.SiteName ?? "").Trim();

        if (name.Length == 0)
            return BadRequest(new { message = "Site name is required" });

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SiteCreate,
            new { p_name = name },
            commandType: CommandType.StoredProcedure);

        if (newId == -1)
            return Conflict(new { message = "Site name already exists" });

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "site",
            recordId: newId,
            recordName: name,
            newValues: new { SiteId = newId, SiteName = name }
        );

        dto.SiteId = newId;
        dto.SiteName = name;

        return Ok(dto);
    }

    // POST: api/sites/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(SiteDto dto)
    {
        if (!await HasPermissionAsync("site.update"))
            return Forbidden("You do not have permission to update sites.");

        if (dto.SiteId <= 0)
            return BadRequest(new { message = "Site id is required" });

        var name = (dto.SiteName ?? "").Trim();

        if (name.Length == 0)
            return BadRequest(new { message = "Site name is required" });

        var old = await _db.QueryFirstOrDefaultAsync<SiteDto>(
            DbFunctions.SiteGetById,
            new { p_id = dto.SiteId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SiteUpdate,
            new { p_id = dto.SiteId, p_name = name },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "site",
                recordId: dto.SiteId,
                recordName: name,
                oldValues: new { old.SiteName },
                newValues: new { SiteName = name }
            );

        return result switch
        {
            0 => NotFound(new { message = "Site not found" }),
            -1 => Conflict(new { message = "Site name already exists" }),
            _ => NoContent()
        };
    }

    // POST: api/sites/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(SiteDto dto)
    {
        if (!await HasPermissionAsync("site.delete"))
            return Forbidden("You do not have permission to delete sites.");

        if (dto.SiteId <= 0)
            return BadRequest(new { message = "Site id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<SiteDto>(
            DbFunctions.SiteGetById,
            new { p_id = dto.SiteId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.SiteDelete,
            new { p_id = dto.SiteId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "site",
                recordId: dto.SiteId,
                recordName: old.SiteName,
                oldValues: old
            );

        return result switch
        {
            0 => NotFound(new { message = "Site not found" }),
            -2 => Conflict(new
            {
                message = "Cannot delete: this site is used in expenses or labour bills"
            }),
            _ => NoContent()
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

        if (_db.State != ConnectionState.Open)
            _db.Open();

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
