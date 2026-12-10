using System.Data;
using Dapper;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs;

namespace ProjectAdvertex.Repositories;

public interface IUserPermissionRepository
{
    Task<IEnumerable<UserPermissionDto>> GetAllAsync(int userId);

    Task<int> SetAsync(
        int userId,
        int permissionId,
        bool? isAllowed
    );
}

public class UserPermissionRepository : IUserPermissionRepository
{
    private readonly IDbConnection _db;

    public UserPermissionRepository(IDbConnection db)
    {
        _db = db;
    }

    public async Task<IEnumerable<UserPermissionDto>> GetAllAsync(int userId)
    {
        return await _db.QueryAsync<UserPermissionDto>(
            DbFunctions.UserPermissionsGetAll,
            new { p_user_id = userId },
            commandType: CommandType.StoredProcedure
        );
    }

    public async Task<int> SetAsync(
        int userId,
        int permissionId,
        bool? isAllowed)
    {
        return await _db.ExecuteScalarAsync<int>(
            DbFunctions.UserPermissionSet,
            new
            {
                p_user_id = userId,
                p_permission_id = permissionId,
                p_is_allowed = isAllowed
            },
            commandType: CommandType.StoredProcedure
        );
    }
}