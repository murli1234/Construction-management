using System.Data;
using System.Text.Json;
using System.Text.Json.Nodes;
using Dapper;
using ProjectAdvertex.Constants;

namespace ProjectAdvertex.Services;

public interface IAuditLogWriter
{
    // Log likhta hai. Fail ho to 0 deta hai, exception nahi (user ka kaam nahi rukta)
    Task<long> LogAsync(
        string action,
        string? module,
        int? recordId = null,
        string? recordName = null,
        object? oldValues = null,
        object? newValues = null,
        string status = "success",
        string? details = null);
}

public class AuditLogWriter : IAuditLogWriter
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    // In naam wali keys log me kabhi nahi jayengi
    private static readonly string[] SensitiveWords = { "password", "hash", "token", "secret" };

    private readonly IDbConnection _db;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ILogger<AuditLogWriter> _logger;

    public AuditLogWriter(
        IDbConnection db,
        IHttpContextAccessor httpContextAccessor,
        ILogger<AuditLogWriter> logger)
    {
        _db = db;
        _httpContextAccessor = httpContextAccessor;
        _logger = logger;
    }

    public async Task<long> LogAsync(
        string action,
        string? module,
        int? recordId = null,
        string? recordName = null,
        object? oldValues = null,
        object? newValues = null,
        string status = "success",
        string? details = null)
    {
        try
        {
            var context = _httpContextAccessor.HttpContext;

            int? userId = int.TryParse(context?.User.FindFirst(AuthClaims.UserId)?.Value, out var id)
                ? id
                : null;

            return await _db.ExecuteScalarAsync<long>(
                DbFunctions.AuditLogAdd,
                new
                {
                    p_action = action.Trim().ToUpperInvariant(),
                    p_user_id = userId,
                    p_user_name = context?.User.FindFirst(AuthClaims.LoginId)?.Value,
                    p_module = module?.Trim().ToLowerInvariant(),
                    p_record_id = recordId,
                    p_record_name = recordName,
                    p_old_values = ToSafeJson(oldValues),
                    p_new_values = ToSafeJson(newValues),
                    p_ip = context?.Connection.RemoteIpAddress?.ToString(),
                    p_user_agent = context?.Request.Headers.UserAgent.ToString(),
                    p_status = status,
                    p_details = details
                },
                commandType: CommandType.StoredProcedure);
        }
        catch (Exception ex)
        {
            // Log likhne me gadbad ho to asli kaam (supplier save etc.) nahi rukna chahiye
            _logger.LogError(ex, "Audit log could not be written: {Action} {Module}", action, module);
            return 0;
        }
    }

    // Object ko JSON text banata hai, aur password/hash/token/secret wali keys hata deta hai
    private static string? ToSafeJson(object? value)
    {
        if (value == null) return null;

        var node = JsonSerializer.SerializeToNode(value, JsonOptions);
        RemoveSensitive(node);
        return node?.ToJsonString();
    }

    private static void RemoveSensitive(JsonNode? node)
    {
        if (node is JsonObject obj)
        {
            var remove = obj
                .Select(p => p.Key)
                .Where(k => SensitiveWords.Any(w => k.Contains(w, StringComparison.OrdinalIgnoreCase)))
                .ToList();

            foreach (var key in remove)
                obj.Remove(key);

            foreach (var child in obj.Select(p => p.Value).ToList())
                RemoveSensitive(child);
        }
        else if (node is JsonArray arr)
        {
            foreach (var child in arr)
                RemoveSensitive(child);
        }
    }
}