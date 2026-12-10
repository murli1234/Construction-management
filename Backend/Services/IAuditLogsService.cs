using ProjectAdvertex.DTOs.AuditLogs;

namespace ProjectAdvertex.Services;

public interface IAuditLogsService
{
    Task<AuditLogDto?> GetByIdAsync(long id);
    Task<AuditLogPagedResponseDto> GetAllAsync(AuditLogFilterDto filter);
    Task<(int newId, string? error)> RestoreAsync(long logId);
}
