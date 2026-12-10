
using System.Data;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs.AuditLogs;
using ProjectAdvertex.DTOs.Auth;
using ProjectAdvertex.Services;

namespace ProjectAdvertex.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class AuditLogsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogsService _service;
    private readonly IAuditLogWriter _auditLogWriter;

    public AuditLogsController(
        IDbConnection db,
        IAuditLogsService service,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _service = service;
        _auditLogWriter = auditLogWriter;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll(
        [FromQuery] AuditLogFilterDto filter)
    {
        if (!await HasPermissionAsync("audit.view"))
            return Forbidden("You do not have permission to view audit logs.");

        var result = await _service.GetAllAsync(filter);
        return Ok(result);
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id)
    {
        if (!await HasPermissionAsync("audit.view"))
            return Forbidden("You do not have permission to view audit logs.");

        var result = await _service.GetByIdAsync(id);

        if (result == null)
            return NotFound(new { message = "Audit log not found." });

        return Ok(result);
    }

    // POST: api/auditlogs/restore
    // Body: { "logId": 42 }
    [HttpPost("restore")]
    public async Task<IActionResult> Restore(
        [FromBody] AuditLogRestoreDto dto)
    {
        if (!await HasPermissionAsync("audit.restore"))
            return Forbidden("You do not have permission to restore records.");

        if (dto.LogId <= 0)
            return BadRequest(new { message = "Valid log id is required." });

        var (newId, error) = await _service.RestoreAsync(dto.LogId);

        if (error != null)
            return BadRequest(new { message = error });

        await _auditLogWriter.LogAsync(
            action: "RESTORE",
            module: null,
            recordId: newId,
            recordName: $"RestoredFromLog#{dto.LogId}",
            details: $"Restored from audit log id {dto.LogId}. New record id: {newId}"
        );

        return Ok(new
        {
            message = "Record restored successfully.",
            newId
        });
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
