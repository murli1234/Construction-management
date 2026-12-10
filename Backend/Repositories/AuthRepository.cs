using Dapper;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs;
using ProjectAdvertex.DTOs.Auth;
using System.Data;

namespace ProjectAdvertex.Repositories;

public interface IAuthRepository
{
    Task<int> GetUserCountAsync();
    Task<int> RegisterFirstAsync(string loginId, string email, string fullName, string passwordHash, string? ip, string? userAgent);
    Task<int> AdminResetPasswordAsync(
    int userId,
    string newHash,
    string? ip,
    string? userAgent
);
    Task<AuthUser?> GetByLoginAsync(string loginId);
    Task<AuthUser?> GetByIdAsync(int userId);
    Task<AuthUser?> GetByEmailAsync(string email);

    Task<int> LoginFailedAsync(string loginId, string? ip, string? userAgent);
    Task<int> LoginSuccessAsync(int userId, string? ip, string? userAgent);

    Task<bool> SessionCheckAsync(int userId, int tokenVersion);
    Task<List<string>> GetPermissionsAsync(int userId);

    Task<int> ChangePasswordAsync(int userId, string newHash, string? ip, string? userAgent);
    Task<int> CreateResetTokenAsync(int userId, string tokenHash, int minutes, string? ip, string? userAgent);
    Task<int> ResetPasswordAsync(string tokenHash, string newHash, string? ip, string? userAgent);

    Task AddLogAsync(string action, int? userId, string? userName, string? module,
                     int? recordId = null, string? recordName = null,
                     string? ip = null, string? userAgent = null,
                     string status = "success", string? details = null);
    Task<int> CreateUserAsync(
    string loginId,
    string? email,
    string passwordHash,
    int employeeId,
    bool mustChange,
    int actorId,
    string? ip,
    string? userAgent
);
    Task<int> SetUserPermissionAsync(
    int userId,
    int permissionId,
    bool? isAllowed
);
    Task<List<PermissionDto>> GetAllPermissionsAsync();
    Task<List<UserPermissionDto>> GetUserPermissionsAllAsync(int userId);
}

public class AuthRepository : IAuthRepository
{
    private readonly IDbConnection _db;

    public AuthRepository(IDbConnection db)
    {
        _db = db;
    }

    public Task<int> GetUserCountAsync() =>
        _db.ExecuteScalarAsync<int>(DbFunctions.UserCount,
            commandType: CommandType.StoredProcedure);

    // return: user id | -5 registration permanently closed
    public Task<int> RegisterFirstAsync(string loginId, string email, string fullName,
                                        string passwordHash, string? ip, string? userAgent) =>
        _db.ExecuteScalarAsync<int>(DbFunctions.UserRegisterFirst,
            new
            {
                p_login_id = loginId,
                p_email = email,
                p_full_name = fullName,
                p_password_hash = passwordHash,
                p_ip = ip,
                p_user_agent = userAgent
            },
            commandType: CommandType.StoredProcedure);

    public Task<AuthUser?> GetByLoginAsync(string loginId) =>
        _db.QueryFirstOrDefaultAsync<AuthUser>(DbFunctions.UserGetByLogin,
            new { p_login_id = loginId },
            commandType: CommandType.StoredProcedure);

    public Task<AuthUser?> GetByIdAsync(int userId) =>
        _db.QueryFirstOrDefaultAsync<AuthUser>(DbFunctions.UserGetById,
            new { p_id = userId },
            commandType: CommandType.StoredProcedure);

    public Task<AuthUser?> GetByEmailAsync(string email) =>
        _db.QueryFirstOrDefaultAsync<AuthUser>(DbFunctions.UserGetByEmail,
            new { p_email = email },
            commandType: CommandType.StoredProcedure);

    // return: 1..4 attempt number | -1 account lock | 0 aisa user nahi
    public Task<int> LoginFailedAsync(string loginId, string? ip, string? userAgent) =>
        _db.ExecuteScalarAsync<int>(DbFunctions.UserLoginFailed,
            new { p_login_id = loginId, p_ip = ip, p_user_agent = userAgent },
            commandType: CommandType.StoredProcedure);

    public Task<int> LoginSuccessAsync(int userId, string? ip, string? userAgent) =>
        _db.ExecuteScalarAsync<int>(DbFunctions.UserLoginSuccess,
            new { p_user_id = userId, p_ip = ip, p_user_agent = userAgent },
            commandType: CommandType.StoredProcedure);

    public async Task<bool> SessionCheckAsync(int userId, int tokenVersion)
    {
        var result = await _db.ExecuteScalarAsync<int>(DbFunctions.UserSessionCheck,
            new { p_user_id = userId, p_token_version = tokenVersion },
            commandType: CommandType.StoredProcedure);
        return result == 1;
    }

    public async Task<List<string>> GetPermissionsAsync(int userId)
    {
        var list = await _db.QueryAsync<string>(DbFunctions.UserPermissionsGet,
            new { p_user_id = userId },
            commandType: CommandType.StoredProcedure);
        return list.ToList();
    }

    // return: naya token_version | 0 user nahi mila
    public Task<int> ChangePasswordAsync(int userId, string newHash, string? ip, string? userAgent) =>
        _db.ExecuteScalarAsync<int>(DbFunctions.UserChangePassword,
            new { p_user_id = userId, p_new_hash = newHash, p_ip = ip, p_user_agent = userAgent },
            commandType: CommandType.StoredProcedure);

    // return: token id | -1 ghante me 3 se zyada request
    public Task<int> CreateResetTokenAsync(int userId, string tokenHash, int minutes, string? ip, string? userAgent) =>
        _db.ExecuteScalarAsync<int>(DbFunctions.ResetTokenCreate,
            new { p_user_id = userId, p_token_hash = tokenHash, p_minutes = minutes, p_ip = ip, p_user_agent = userAgent },
            commandType: CommandType.StoredProcedure);

    // return: user id | 0 token galat, expire ya use ho chuka
    public Task<int> ResetPasswordAsync(string tokenHash, string newHash, string? ip, string? userAgent) =>
        _db.ExecuteScalarAsync<int>(DbFunctions.ResetPassword,
            new { p_token_hash = tokenHash, p_new_hash = newHash, p_ip = ip, p_user_agent = userAgent },
            commandType: CommandType.StoredProcedure);

    // Logout, access denied jaise events ke liye
    public async Task AddLogAsync(string action, int? userId, string? userName, string? module,
                                  int? recordId = null, string? recordName = null,
                                  string? ip = null, string? userAgent = null,
                                  string status = "success", string? details = null)
    {
        await _db.ExecuteScalarAsync<long>(DbFunctions.AuditLogAdd,
            new
            {
                p_action = action,
                p_user_id = userId,
                p_user_name = userName,
                p_module = module,
                p_record_id = recordId,
                p_record_name = recordName,
                p_ip = ip,
                p_user_agent = userAgent,
                p_status = status,
                p_details = details
            },
            commandType: CommandType.StoredProcedure);
    }
    public Task<int> CreateUserAsync(
    string loginId,
    string? email,
    string passwordHash,
    int employeeId,
    bool mustChange,
    int actorId,
    string? ip,
    string? userAgent)
    {
        return _db.ExecuteScalarAsync<int>(
            DbFunctions.UserCreate,
            new
            {
                p_login_id = loginId,
                p_email = email,
                p_full_name = (string?)null,
                p_password_hash = passwordHash,
                p_employee_id = employeeId,
                p_must_change = mustChange,
                p_actor_id = actorId,
                p_ip = ip,
                p_user_agent = userAgent
            },
            commandType: CommandType.StoredProcedure
        );
    }
    public Task<int> SetUserPermissionAsync(
    int userId,
    int permissionId,
    bool? isAllowed)
    {
        return _db.ExecuteScalarAsync<int>(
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
    public async Task<List<PermissionDto>> GetAllPermissionsAsync()
    {
        var permissions = await _db.QueryAsync<PermissionDto>(
            DbFunctions.PermissionGetAll,
            commandType: CommandType.StoredProcedure
        );

        return permissions.ToList();
    }
    public async Task<List<UserPermissionDto>> GetUserPermissionsAllAsync(int userId)
    {
        var permissions = await _db.QueryAsync<UserPermissionDto>(
            DbFunctions.UserPermissionsGetAll,
            new { p_user_id = userId },
            commandType: CommandType.StoredProcedure
        );

        return permissions.ToList();
    }

    public Task<int> AdminResetPasswordAsync(
    int userId,
    string newHash,
    string? ip,
    string? userAgent)
    {
        return _db.ExecuteScalarAsync<int>(
            DbFunctions.UserAdminResetPassword,
            new
            {
                p_user_id = userId,
                p_new_hash = newHash,
                p_ip = ip,
                p_user_agent = userAgent
            },
            commandType: CommandType.StoredProcedure
        );
    }

}