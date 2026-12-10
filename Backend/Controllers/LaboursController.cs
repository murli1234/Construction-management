
using System.Data;
using System.Text.RegularExpressions;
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
public class LaboursController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public LaboursController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/labours or api/labours?search=abc
    [HttpGet]
    public async Task<ActionResult<IEnumerable<LabourDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("labour.view"))
            return Forbidden("You do not have permission to view labours.");

        var list = await _db.QueryAsync<LabourDto>(
            DbFunctions.LabourGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/labours/get
    [HttpPost("get")]
    public async Task<ActionResult<LabourDto>> GetById(LabourDto dto)
    {
        if (!await HasPermissionAsync("labour.view"))
            return Forbidden("You do not have permission to view labours.");

        if (dto.LabourId <= 0)
            return BadRequest(new { message = "Labour id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<LabourDto>(
            DbFunctions.LabourGetById,
            new { p_id = dto.LabourId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Labour not found" });

        return Ok(item);
    }

    // POST: api/labours/create
    [HttpPost("create")]
    public async Task<ActionResult<LabourDto>> Create(LabourDto dto)
    {
        if (!await HasPermissionAsync("labour.create"))
            return Forbidden("You do not have permission to create labours.");

        var name = (dto.LabourName ?? "").Trim();
        var mobile = Clean(dto.Mobile);

        if (name.Length == 0)
            return BadRequest(new { message = "Labour name is required" });

        if (mobile != null &&
            !Regex.IsMatch(mobile, @"^(\+91)?[0-9]{10}$"))
        {
            return BadRequest(new
            {
                message = "Enter a valid 10 digit mobile number (optionally with +91)"
            });
        }

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourCreate,
            new
            {
                p_labour_name = name,
                p_registration_date = dto.RegistrationDate,
                p_mobile = mobile
            },
            commandType: CommandType.StoredProcedure);

        if (newId == -1)
            return Conflict(new { message = "Labour name already exists" });

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating labour." });

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "labour",
            recordId: newId,
            recordName: name,
            newValues: new
            {
                LabourName = name,
                dto.RegistrationDate,
                Mobile = mobile
            }
        );

        dto.LabourId = newId;
        dto.LabourName = name;
        dto.Mobile = mobile;

        return Ok(dto);
    }

    // POST: api/labours/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(LabourDto dto)
    {
        if (!await HasPermissionAsync("labour.update"))
            return Forbidden("You do not have permission to update labours.");

        if (dto.LabourId <= 0)
            return BadRequest(new { message = "Labour id is required" });

        var name = (dto.LabourName ?? "").Trim();
        var mobile = Clean(dto.Mobile);

        if (name.Length == 0)
            return BadRequest(new { message = "Labour name is required" });

        if (mobile != null &&
            !Regex.IsMatch(mobile, @"^(\+91)?[0-9]{10}$"))
        {
            return BadRequest(new
            {
                message = "Enter a valid 10 digit mobile number (optionally with +91)"
            });
        }

        var old = await _db.QueryFirstOrDefaultAsync<LabourDto>(
            DbFunctions.LabourGetById,
            new { p_id = dto.LabourId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourUpdate,
            new
            {
                p_id = dto.LabourId,
                p_labour_name = name,
                p_registration_date = dto.RegistrationDate,
                p_mobile = mobile
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "labour",
                recordId: dto.LabourId,
                recordName: name,
                oldValues: new
                {
                    old.LabourName,
                    old.RegistrationDate,
                    old.Mobile
                },
                newValues: new
                {
                    LabourName = name,
                    dto.RegistrationDate,
                    Mobile = mobile
                }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Labour not found" }),
            -1 => Conflict(new { message = "Labour name already exists" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating labour." })
        };
    }

    // POST: api/labours/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(LabourDto dto)
    {
        if (!await HasPermissionAsync("labour.delete"))
            return Forbidden("You do not have permission to delete labours.");

        if (dto.LabourId <= 0)
            return BadRequest(new { message = "Labour id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<LabourDto>(
            DbFunctions.LabourGetById,
            new { p_id = dto.LabourId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.LabourDelete,
            new { p_id = dto.LabourId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "labour",
                recordId: dto.LabourId,
                recordName: old.LabourName,
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Labour not found" }),
            -2 => Conflict(new { message = "Cannot delete: this labour is used in expenses or labour bills" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting labour." })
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
