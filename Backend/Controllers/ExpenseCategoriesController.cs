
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
public class ExpenseCategoriesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly IAuditLogWriter _auditLogWriter;

    public ExpenseCategoriesController(
        IDbConnection db,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _auditLogWriter = auditLogWriter;
    }

    // GET: api/expensecategories?search=abc
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ExpenseCategoryDto>>> GetAll(
        [FromQuery] string? search)
    {
        if (!await HasPermissionAsync("expense_category.view"))
            return Forbidden("You do not have permission to view expense categories.");

        var list = await _db.QueryAsync<ExpenseCategoryDto>(
            DbFunctions.ExpenseCategoryGetAll,
            new { p_search = (search ?? "").Trim() },
            commandType: CommandType.StoredProcedure);

        return Ok(list);
    }

    // POST: api/expensecategories/get
    [HttpPost("get")]
    public async Task<ActionResult<ExpenseCategoryDto>> GetById(
        ExpenseCategoryDto dto)
    {
        if (!await HasPermissionAsync("expense_category.view"))
            return Forbidden("You do not have permission to view expense categories.");

        if (dto.CategoryId <= 0)
            return BadRequest(new { message = "Category id is required" });

        var item = await _db.QueryFirstOrDefaultAsync<ExpenseCategoryDto>(
            DbFunctions.ExpenseCategoryGetById,
            new { p_id = dto.CategoryId },
            commandType: CommandType.StoredProcedure);

        if (item == null)
            return NotFound(new { message = "Category not found" });

        return Ok(item);
    }

    // POST: api/expensecategories/create
    [HttpPost("create")]
    public async Task<ActionResult<ExpenseCategoryDto>> Create(
        ExpenseCategoryDto dto)
    {
        if (!await HasPermissionAsync("expense_category.create"))
            return Forbidden("You do not have permission to create expense categories.");

        var name = (dto.CategoryName ?? "").Trim();

        if (name.Length == 0)
            return BadRequest(new { message = "Category name is required" });

        var newId = await _db.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseCategoryCreate,
            new { p_name = name },
            commandType: CommandType.StoredProcedure);

        if (newId == -1)
            return Conflict(new { message = "Category name already exists" });

        if (newId <= 0)
            return StatusCode(500, new { message = "Unexpected error while creating category" });

        await _auditLogWriter.LogAsync(
            action: "CREATE",
            module: "expense_category",
            recordId: newId,
            recordName: name,
            newValues: new { CategoryId = newId, CategoryName = name }
        );

        dto.CategoryId = newId;
        dto.CategoryName = name;

        return Ok(dto);
    }

    // POST: api/expensecategories/update
    [HttpPost("update")]
    public async Task<IActionResult> Update(ExpenseCategoryDto dto)
    {
        if (!await HasPermissionAsync("expense_category.update"))
            return Forbidden("You do not have permission to update expense categories.");

        if (dto.CategoryId <= 0)
            return BadRequest(new { message = "Category id is required" });

        var name = (dto.CategoryName ?? "").Trim();

        if (name.Length == 0)
            return BadRequest(new { message = "Category name is required" });

        var old = await _db.QueryFirstOrDefaultAsync<ExpenseCategoryDto>(
            DbFunctions.ExpenseCategoryGetById,
            new { p_id = dto.CategoryId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseCategoryUpdate,
            new { p_id = dto.CategoryId, p_name = name },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "UPDATE",
                module: "expense_category",
                recordId: dto.CategoryId,
                recordName: name,
                oldValues: new { old.CategoryName },
                newValues: new { CategoryName = name }
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Category not found" }),
            -1 => Conflict(new { message = "Category name already exists" }),
            _ => StatusCode(500, new { message = "Unexpected error while updating category" })
        };
    }

    // POST: api/expensecategories/delete
    [HttpPost("delete")]
    public async Task<IActionResult> Delete(ExpenseCategoryDto dto)
    {
        if (!await HasPermissionAsync("expense_category.delete"))
            return Forbidden("You do not have permission to delete expense categories.");

        if (dto.CategoryId <= 0)
            return BadRequest(new { message = "Category id is required" });

        var old = await _db.QueryFirstOrDefaultAsync<ExpenseCategoryDto>(
            DbFunctions.ExpenseCategoryGetById,
            new { p_id = dto.CategoryId },
            commandType: CommandType.StoredProcedure);

        var result = await _db.ExecuteScalarAsync<int>(
            DbFunctions.ExpenseCategoryDelete,
            new { p_id = dto.CategoryId },
            commandType: CommandType.StoredProcedure);

        if (result == 1 && old != null)
        {
            await _auditLogWriter.LogAsync(
                action: "DELETE",
                module: "expense_category",
                recordId: dto.CategoryId,
                recordName: old.CategoryName,
                oldValues: old
            );
        }

        return result switch
        {
            1 => NoContent(),
            0 => NotFound(new { message = "Category not found" }),
            -2 => Conflict(new { message = "Cannot delete: this category is used in expenses" }),
            _ => StatusCode(500, new { message = "Unexpected error while deleting category" })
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
