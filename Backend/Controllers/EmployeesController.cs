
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
public class EmployeesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public EmployeesController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/employees?search=abc
    [HttpGet]
    public async Task<ActionResult<IEnumerable<EmployeeDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("employee.view"))
            return Forbidden("You do not have permission to view employees.");

        var list = await _db.QueryAsync<EmployeeDto>(
            DbFunctions.EmployeeGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/employees/get
    [HttpPost("get")]
    public async Task<ActionResult<EmployeeDto>> GetById(EmployeeDto dto)
    {
        if (!await HasPermissionAsync("employee.view"))
            return Forbidden("You do not have permission to view employees.");

        if (dto.EmployeeId <= 0)
            return BadRequest(new { message = "Employee id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<EmployeeDto>(
            DbFunctions.EmployeeGetById,
            new { p_id = dto.EmployeeId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Employee not found" });

        return Ok(item);
    }

    // POST: api/employees/create
    [HttpPost("create")]
    public async Task<ActionResult<EmployeeDto>> Create(EmployeeDto dto)
    {
        if (!await HasPermissionAsync("employee.create"))
            return Forbidden("You do not have permission to create employees.");

        var fullName = (dto.FullName ?? "").Trim();
        var contact = Clean(dto.ContactNo);
        var bankAccount = Clean(dto.BankAccountNo);
        var ifsc = Clean(dto.IfscCode)?.ToUpperInvariant();
        var passbookUrl = Clean(dto.PassbookFileUrl);
        var address = Clean(dto.Address);
        var photoFileUrl = Clean(dto.PhotoFileUrl);

        if (fullName.Length == 0)
            return BadRequest(new { message = "Employee name is required" });

        if (contact != null &&
            !Regex.IsMatch(contact, @"^(\+91)?[0-9]{10}$"))
        {
            return BadRequest(new
            {
                message = "Enter a valid 10 digit contact number (optionally with +91)"
            });
        }

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeCreate,
            new
            {
                p_emp_code = (string?)null,
                p_full_name = fullName,
                p_contact_no = contact,
                p_joining_date = dto.JoiningDate,
                p_bank_account_no = bankAccount,
                p_ifsc_code = ifsc,
                p_passbook_file_url = passbookUrl,
                p_address = address,
                p_photo_file_url = photoFileUrl
            },
            commandType: CommandType.StoredProcedure);

        if (newId == -3)
            return Conflict(new { message = "Employee code already exists" });

        if (newId <= 0)
        {
            return StatusCode(500, new
            {
                message = "Unexpected error while creating employee"
            });
        }

        var createdEmployee = await _db.QueryFirstOrDefaultAsync<EmployeeDto>(
            DbFunctions.EmployeeGetById,
            new { p_id = newId },
            commandType: CommandType.StoredProcedure);

        if (createdEmployee == null)
        {
            return StatusCode(500, new
            {
                message = "Employee created but details could not be retrieved"
            });
        }

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "employee",
            recordId: newId,
            recordName: fullName,
            newValues: new
            {
                createdEmployee.EmpCode,
                createdEmployee.FullName,
                createdEmployee.ContactNo,
                createdEmployee.JoiningDate,
                createdEmployee.BankAccountNo,
                createdEmployee.IfscCode,
                createdEmployee.Address
            }
        );

        return Ok(createdEmployee);
    }

    // POST: api/employees/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(EmployeeDto dto)
    {
        if (!await HasPermissionAsync("employee.update"))
            return Forbidden("You do not have permission to update employees.");

        if (dto.EmployeeId <= 0)
            return BadRequest(new { message = "Employee id is required" });

        var empCode = Clean(dto.EmpCode);
        var fullName = (dto.FullName ?? "").Trim();
        var contact = Clean(dto.ContactNo);
        var bankAccount = Clean(dto.BankAccountNo);
        var ifsc = Clean(dto.IfscCode)?.ToUpperInvariant();
        var passbookUrl = Clean(dto.PassbookFileUrl);
        var address = Clean(dto.Address);
        var photoFileUrl = Clean(dto.PhotoFileUrl);

        if (fullName.Length == 0)
            return BadRequest(new { message = "Employee name is required" });

        if (contact != null &&
            !Regex.IsMatch(contact, @"^(\+91)?[0-9]{10}$"))
        {
            return BadRequest(new
            {
                message = "Enter a valid 10 digit contact number (optionally with +91)"
            });
        }

        var old = await _db.QueryFirstOrDefaultAsync<EmployeeDto>(
            DbFunctions.EmployeeGetById,
            new { p_id = dto.EmployeeId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeUpdate,
            new
            {
                p_id = dto.EmployeeId,
                p_emp_code = empCode,
                p_full_name = fullName,
                p_contact_no = contact,
                p_joining_date = dto.JoiningDate,
                p_bank_account_no = bankAccount,
                p_ifsc_code = ifsc,
                p_passbook_file_url = passbookUrl,
                p_address = address,
                p_photo_file_url = photoFileUrl
            },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "employee",
                recordId: dto.EmployeeId,
                recordName: fullName,
                oldValues: new
                {
                    old.EmpCode,
                    old.FullName,
                    old.ContactNo,
                    old.JoiningDate,
                    old.BankAccountNo,
                    old.IfscCode,
                    old.Address
                },
                newValues: new
                {
                    EmpCode = empCode,
                    FullName = fullName,
                    ContactNo = contact,
                    dto.JoiningDate,
                    BankAccountNo = bankAccount,
                    IfscCode = ifsc,
                    Address = address
                }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Employee not found" }),
            -3 => Conflict(new { message = "Employee code already exists" }),
            _ => StatusCode(500, new
            {
                message = "Unexpected error while updating employee"
            })
        };
    }

    // POST: api/employees/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(EmployeeDto dto)
    {
        if (!await HasPermissionAsync("employee.delete"))
            return Forbidden("You do not have permission to delete employees.");

        if (dto.EmployeeId <= 0)
            return BadRequest(new { message = "Employee id is required" });

        // Get existing employee details for audit log
        var old = await _db.QueryFirstOrDefaultAsync<EmployeeDto>(
            DbFunctions.EmployeeGetById,
            new { p_id = dto.EmployeeId },
            commandType: CommandType.StoredProcedure);

        if (old == null)
        {
            return NotFound(new
            {
                message = "Employee not found or already inactive."
            });
        }

        // Current logged-in user ID
        var actorId = GetActorId();

        // Smart Delete PostgreSQL function
        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.EmployeeDelete,
            new
            {
                p_id = dto.EmployeeId,
                p_actor_id = actorId
            },
            commandType: CommandType.StoredProcedure);

        // Result 1: Permanent Delete
        if (result == 1)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "employee",
                recordId: dto.EmployeeId,
                recordName: old.FullName,
                oldValues: old
            );

            return Ok(new
            {
                success = true,
                code = 1,
                message = "Employee permanently deleted successfully."
            });
        }

        // Result 2: Deactivated due to linked records
        if (result == 2)
        {
            await _auditLogWriter.LogAsync(
                action: "DEACTIVATE",
                module: "employee",
                recordId: dto.EmployeeId,
                recordName: old.FullName,
                oldValues: old
            );

            return Ok(new
            {
                success = true,
                code = 2,
                message = "Employee has been deactivated because linked records exist. Historical records are safe."
            });
        }

        // Other results
        return result switch
        {
            0 => NotFound(new
            {
                message = "Employee not found or already inactive."
            }),

            -2 => Conflict(new
            {
                message = "Employee deletion was blocked by related records."
            }),

            _ => StatusCode(500, new
            {
                message = "Unexpected error while deleting employee."
            })
        };
    }

    // Get current logged-in user ID
    private int? GetActorId()
    {
        return int.TryParse(
            User.FindFirst(AuthClaims.UserId)?.Value,
            out var id)
            ? id
            : null;
    }

    // Permission Check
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

    // Forbidden Response
    private ObjectResult Forbidden(string message)
    {
        return StatusCode(403, new { message });
    }

    // Clean Input
    private static string? Clean(string? value)
    {
        return string.IsNullOrWhiteSpace(value)
            ? null
            : value.Trim();
    }
}
