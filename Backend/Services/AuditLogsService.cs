using ProjectAdvertex.DTOs.AuditLogs;
using ProjectAdvertex.Repositories;

namespace ProjectAdvertex.Services;

public class AuditLogsService : IAuditLogsService
{
    private readonly IAuditLogsRepository _repository;

    public AuditLogsService(IAuditLogsRepository repository)
    {
        _repository = repository;
    }

    public async Task<AuditLogDto?> GetByIdAsync(long id)
    {
        if (id <= 0) return null;
        return await _repository.GetByIdAsync(id);
    }

    public async Task<AuditLogPagedResponseDto> GetAllAsync(AuditLogFilterDto filter)
    {
        filter.PageNumber = Math.Max(1, filter.PageNumber);
        filter.PageSize = Math.Clamp(filter.PageSize, 1, 100);
        return await _repository.GetAllAsync(filter);
    }

    public async Task<(int newId, string? error)> RestoreAsync(long logId)
    {
        var log = await _repository.GetByIdAsync(logId);

        if (log == null)
            return (0, "Audit log not found.");

        if (!string.Equals(log.Action, "DELETE", StringComparison.OrdinalIgnoreCase))
            return (0, "Only DELETE logs can be restored.");

        if (string.IsNullOrWhiteSpace(log.OldValues))
            return (0, "No old values found in this log.");

        return await _repository.RestoreAsync(log);
    }
}
