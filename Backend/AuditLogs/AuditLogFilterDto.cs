namespace ProjectAdvertex.DTOs.AuditLogs;

public class AuditLogFilterDto
{
    public int PageNumber { get; set; } = 1;

    public int PageSize { get; set; } = 20;

    public int? UserId { get; set; }

    public string? Action { get; set; }

    public string? Module { get; set; }

    public string? Status { get; set; }

    public DateTime? FromDate { get; set; }

    public DateTime? ToDate { get; set; }

    public string? Search { get; set; }
}