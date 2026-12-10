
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
public class EmployeeAttendancesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public EmployeeAttendancesController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/employeeattendances?search=Rahul
    [HttpGet]
    public async Task<ActionResult<IEnumerable<EmployeeAttendanceDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("attendance.view"))
            return Forbidden("You do not have permission to view attendance records.");

        var list = await _db.QueryAsync<EmployeeAttendanceDto>(
            DbFunctions.EmployeeAttendanceGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/employeeattendances/get
    [HttpPost("get")]
    public async Task<ActionResult<EmployeeAttendanceDto>> GetById(
        EmployeeAttendanceDto dto)
    {
        if (!await HasPermissionAsync("attendance.view"))
            return Forbidden("You do not have permission to view attendance records.");

        if (dto.AttendanceId <= 0)
            return BadRequest(new { message = "Attendance id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<EmployeeAttendanceDto>(
            DbFunctions.EmployeeAttendanceGetById,
            new { p_id = dto.AttendanceId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Attendance record not found" });

        return Ok(item);
    }

    // POST: api/employeeattendances/create
    [HttpPost("create")]
    public async Task<ActionResult<EmployeeAttendanceDto>> Create(
        EmployeeAttendanceDto dto)
    {
        if (!await HasPermissionAsync("attendance.create"))
            return Forbidden("You do not have permission to create attendance records.");

        var status = Clean(dto.Status);

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeAttendanceCreate,
            new
            {
                p_employee_id = dto.EmployeeId,
                p_attendance_date = dto.AttendanceDate,
                p_status = status
            },
            commandType: CommandType.StoredProcedure);

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating attendance record." });

        dto.AttendanceId = newId;
        dto.Status = status;

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "attendance",
            recordId: newId,
            recordName: $"Attendance#{newId}",
           newValues: new { dto.EmployeeId, dto.AttendanceDate, Status = status }
        );

        return Ok(dto);
    }

    // POST: api/employeeattendances/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(EmployeeAttendanceDto dto)
    {
        if (!await HasPermissionAsync("attendance.update"))
            return Forbidden("You do not have permission to update attendance records.");

        if (dto.AttendanceId <= 0)
            return BadRequest(new { message = "Attendance id is required" });

        var status = Clean(dto.Status);

        var old = await _db.QueryFirstOrDefaultAsync<EmployeeAttendanceDto>(
            DbFunctions.EmployeeAttendanceGetById,
            new { p_id = dto.AttendanceId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeAttendanceUpdate,
            new
            {
                p_id = dto.AttendanceId,
                p_employee_id = dto.EmployeeId,
                p_attendance_date = dto.AttendanceDate,
                p_status = status
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "attendance",
                recordId: dto.AttendanceId,
                recordName: $"Attendance#{dto.AttendanceId}",
                oldValues: new { old.EmployeeId, old.AttendanceDate, old.Status },
                newValues: new { dto.EmployeeId, dto.AttendanceDate, Status = status }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Attendance record not found" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating attendance record." })
        };
    }

    // POST: api/employeeattendances/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(EmployeeAttendanceDto dto)
    {
        if (!await HasPermissionAsync("attendance.delete"))
            return Forbidden("You do not have permission to delete attendance records.");

        if (dto.AttendanceId <= 0)
            return BadRequest(new { message = "Attendance id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<EmployeeAttendanceDto>(
            DbFunctions.EmployeeAttendanceGetById,
            new { p_id = dto.AttendanceId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeAttendanceDelete,
            new { p_id = dto.AttendanceId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "attendance",
                recordId: dto.AttendanceId,
                recordName: $"Attendance#{dto.AttendanceId}",
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Attendance record not found" }),
            -2 => Conflict(new { message = "Cannot delete: attendance record is in use" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting attendance record." })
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
