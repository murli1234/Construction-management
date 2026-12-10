using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Dapper;
using System.Data;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs;
using ProjectAdvertex.Repositories;
using ProjectAdvertex.Services;

namespace ProjectAdvertex.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class UserPermissionsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;
    private readonly IAuthRepository _repo;

    public UserPermissionsController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter,
        IAuthRepository repo)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
        _repo = repo;
    }

    private int? GetUserId() =>
        int.TryParse(User.FindFirst(AuthClaims.UserId)?.Value, out var id) ? id : null;

    // POST: api/userpermissions/get
    [HttpPost("get")]
    public async Task<IActionResult> GetAll([FromBody] UserPermissionGetDto dto)
    {
        var actorId = GetUserId();
        if (actorId == null) return Unauthorized();

        var actorPerms = await _repo.GetPermissionsAsync(actorId.Value);
        if (!actorPerms.Contains("user.view", StringComparer.OrdinalIgnoreCase))
            return StatusCode(403, new { message = "You do not have permission to view user permissions." });

        if (dto.UserId <= 0)
            return BadRequest(new { message = "Invalid User ID." });

        var result = await _db.QueryAsync<UserPermissionDto>(
            DbFunctions.UserPermissionsGetAll,
            new { p_user_id = dto.UserId },
            commandType: CommandType.StoredProcedure
        );

        return Ok(result);
    }

    // POST: api/userpermissions/set
    [HttpPost("set")]
    public async Task<IActionResult> SetPermission([FromBody] UserPermissionSetDto dto)
    {
        var actorId = GetUserId();
        if (actorId == null) return Unauthorized();

        var actorPerms = await _repo.GetPermissionsAsync(actorId.Value);
        if (!actorPerms.Contains("user.update", StringComparer.OrdinalIgnoreCase))
            return StatusCode(403, new { message = "You do not have permission to update user permissions." });

        if (dto.UserId <= 0 || dto.PermissionId <= 0)
            return BadRequest(new { message = "Invalid User ID or Permission ID." });

        // old state fetch karo (before change)
        var allPerms = await _repo.GetUserPermissionsAllAsync(dto.UserId);
        var oldPerm = allPerms.FirstOrDefault(p => p.PermissionId == dto.PermissionId);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.UserPermissionSet,
            new
            {
                p_user_id = dto.UserId,
                p_permission_id = dto.PermissionId,
                p_is_allowed = dto.IsAllowed
            },
            commandType: CommandType.StoredProcedure
        );

        if (result == 1)
        {
            var action = dto.IsAllowed == null
                ? "PERMISSION_RESET"
                : dto.IsAllowed == true ? "PERMISSION_GRANTED" : "PERMISSION_DENIED";

            var oldState = oldPerm == null ? "not_set"
                : oldPerm.UserOverride == null ? "not_set"
                : oldPerm.UserOverride == true ? "allowed" : "denied";

            var newState = dto.IsAllowed == null ? "not_set"
                : dto.IsAllowed == true ? "allowed" : "denied";

            await _auditLogWriter.LogAsync(
                action: action,
                module: "user_permission",
                recordId: dto.UserId,
                recordName: $"User#{dto.UserId}",
                oldValues: new { PermissionId = dto.PermissionId, PermissionKey = oldPerm?.PermissionKey, State = oldState },
                newValues: new { PermissionId = dto.PermissionId, PermissionKey = oldPerm?.PermissionKey, State = newState }
            );
        }

        return result switch
        {
            1 => Ok(new { message = "User permission updated successfully." }),
            0 => NotFound(new { message = "User not found or inactive." }),
            -1 => Conflict(new { message = "Super Admin permissions cannot be modified." }),
            -2 => BadRequest(new { message = "Invalid Permission ID." }),
            _ => StatusCode(500, new { message = "Unexpected database response." })
        };
    }
}
