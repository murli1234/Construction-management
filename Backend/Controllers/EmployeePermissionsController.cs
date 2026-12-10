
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
public class EmployeePermissionsController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public EmployeePermissionsController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/employeepermissions/employees?search=abc
    [HttpGet("employees")]
    public async Task<IActionResult> GetEmployees([FromQuery] string? search)
    {
        if (!await HasPermissionAsync("user.view"))
            return Forbidden("You do not have permission to view users.");

        var list = await _db.QueryAsync<EmployeeAccountDto>(
            DbFunctions.EmployeeAccountsGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/employeepermissions/get
    [HttpPost("get")]
    public async Task<IActionResult> Get(EmployeePermissionsGetRequest request)
    {
        if (!await HasPermissionAsync("user.view"))
            return Forbidden("You do not have permission to view user permissions.");

        if (request.UserId <= 0)
            return BadRequest(new { message = "User id is required" });

        var target = await GetUserAsync(request.UserId);

        if (target == null)
            return NotFound(new { message = "User not found" });

        var rows = (await _db.QueryAsync<EmployeePermissionRowDto>(
            DbFunctions.EmployeePermissionsGet,
            new { p_user_id = request.UserId },
            commandType: CommandType.StoredProcedure)).ToList();

        var modules = rows
            .GroupBy(r => r.Module)
            .Select(g => new
            {
                module = g.Key,
                permissions = g.Select(r => new
                {
                    permissionId = r.PermissionId,
                    permissionKey = r.PermissionKey,
                    action = r.Action,
                    isAllowed = r.IsAllowed
                })
            });

        return Ok(new
        {
            userId = target.UserId,
            loginId = target.LoginId,
            fullName = target.FullName,
            isActive = target.IsActive,
            total = rows.Count,
            allowedCount = rows.Count(r => r.IsAllowed),
            modules
        });
    }

    // POST: api/employeepermissions/save
    [HttpPost("save")]
    public async Task<IActionResult> Save(EmployeePermissionsSaveRequest request)
    {
        var actorId = GetActorId();

        if (actorId == null)
            return Unauthorized();

        if (!await HasPermissionAsync("user.update"))
            return Forbidden("You do not have permission to update user permissions.");

        if (request.UserId <= 0)
            return BadRequest(new { message = "User id is required" });

        if (request.PermissionIds == null)
            return BadRequest(new { message = "Permission ids are required" });

        if (request.PermissionIds.Any(id => id <= 0))
            return BadRequest(new { message = "Invalid permission id" });

        var ids = request.PermissionIds.Distinct().ToList();

        var target = await GetUserAsync(request.UserId);

        if (target == null)
            return NotFound(new { message = "User not found" });

        var before = (await _db.QueryAsync<EmployeePermissionRowDto>(
                DbFunctions.EmployeePermissionsGet,
                new { p_user_id = request.UserId },
                commandType: CommandType.StoredProcedure))
            .Where(r => r.IsAllowed)
            .Select(r => r.PermissionKey)
            .OrderBy(k => k)
            .ToList();

        var saved = await _db.QueryFirstAsync<EmployeePermissionsSaveResult>(
            DbFunctions.EmployeePermissionsSave,
            new
            {
                p_user_id = request.UserId,
                p_permission_ids = string.Join(",", ids),
                p_actor_id = actorId.Value
            },
            commandType: CommandType.StoredProcedure);

        switch (saved.Result)
        {
            case 0:
                return NotFound(new { message = "User not found or inactive" });

            case -2:
                return BadRequest(new { message = "Invalid permission id" });

            case -3:
                return BadRequest(new { message = "You cannot change your own permissions" });

            case -4:
                return Forbidden("You can give only the permissions that you have yourself.");

            case -5:
                return BadRequest(new
                {
                    message = "Create, Update or Delete needs the View permission of the same module"
                });

            case 1:
                break;

            default:
                return StatusCode(500, new { message = "Unable to save permissions" });
        }

        var added = Split(saved.Added);
        var removed = Split(saved.Removed);

        if (added.Count == 0 && removed.Count == 0)
            return Ok(new { message = "No changes", added, removed });

        var after = before.Except(removed)
            .Union(added)
            .OrderBy(k => k)
            .ToList();

        await _auditLogWriter.LogAsync(
            action: "PERMISSIONS_UPDATED",
            module: "user",
            recordId: target.UserId,
            recordName: target.LoginId,
            oldValues: new { allowed = before },
            newValues: new { allowed = after },
            details: $"Added {added.Count}, removed {removed.Count}");

        return Ok(new
        {
            message = "Permissions saved successfully",
            added,
            removed
        });
    }

    // POST: api/employeepermissions/remove
    [HttpPost("remove")]
    public async Task<IActionResult> Remove(EmployeePermissionsRemoveRequest request)
    {
        var actorId = GetActorId();

        if (actorId == null)
            return Unauthorized();

        if (!await HasPermissionAsync("user.update"))
            return Forbidden("You do not have permission to update user permissions.");

        if (request.UserId <= 0)
            return BadRequest(new { message = "User id is required" });

        var ids = (request.PermissionIds ?? new List<int>())
            .Distinct()
            .ToList();

        if (!request.RemoveAll && ids.Count == 0)
            return BadRequest(new
            {
                message = "Send permissionIds, or set removeAll to true"
            });

        if (ids.Any(id => id <= 0))
            return BadRequest(new { message = "Invalid permission id" });

        var target = await GetUserAsync(request.UserId);

        if (target == null)
            return NotFound(new { message = "User not found" });

        var before = (await _db.QueryAsync<EmployeePermissionRowDto>(
                DbFunctions.EmployeePermissionsGet,
                new { p_user_id = request.UserId },
                commandType: CommandType.StoredProcedure))
            .Where(r => r.IsAllowed)
            .Select(r => r.PermissionKey)
            .OrderBy(k => k)
            .ToList();

        var done = await _db.QueryFirstAsync<EmployeePermissionsRemoveResult>(
            DbFunctions.EmployeePermissionsRemove,
            new
            {
                p_user_id = request.UserId,
                p_permission_ids = string.Join(",", ids),
                p_remove_all = request.RemoveAll,
                p_actor_id = actorId.Value
            },
            commandType: CommandType.StoredProcedure);

        switch (done.Result)
        {
            case 0:
                return NotFound(new { message = "User not found or inactive" });

            case -2:
                return BadRequest(new { message = "Invalid permission id" });

            case -3:
                return BadRequest(new { message = "You cannot change your own permissions" });

            case 1:
                break;

            default:
                return StatusCode(500, new { message = "Unable to remove permissions" });
        }

        var removed = Split(done.Removed);

        if (removed.Count == 0)
            return Ok(new { message = "No changes", removed });

        var after = before.Except(removed)
            .OrderBy(k => k)
            .ToList();

        await _auditLogWriter.LogAsync(
            action: "PERMISSIONS_REMOVED",
            module: "user",
            recordId: target.UserId,
            recordName: target.LoginId,
            oldValues: new { allowed = before },
            newValues: new { allowed = after },
            details: $"Removed {removed.Count}");

        return Ok(new
        {
            message = "Permissions removed successfully",
            removed
        });
    }

    // Helpers
    private int? GetActorId() =>
        int.TryParse(User.FindFirst(AuthClaims.UserId)?.Value, out var id)
            ? id
            : null;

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

    private Task<AuthUser?> GetUserAsync(int userId) =>
        _db.QueryFirstOrDefaultAsync<AuthUser>(
            DbFunctions.UserGetById,
            new { p_id = userId },
            commandType: CommandType.StoredProcedure);

    private ObjectResult Forbidden(string message) =>
        StatusCode(403, new { message });

    private static List<string> Split(string? text) =>
        string.IsNullOrWhiteSpace(text)
            ? new List<string>()
            : text.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList();
}
