using ProjectAdvertex.DTOs.AuditLogs;

namespace ProjectAdvertex.Repositories;

public interface IAuditLogsRepository
{
    Task<AuditLogDto?> GetByIdAsync(long id);
    Task<AuditLogPagedResponseDto> GetAllAsync(AuditLogFilterDto filter);
    Task<(int result, string? error)> RestoreAsync(AuditLogDto log);
}
