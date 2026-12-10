namespace ProjectAdvertex.DTOs.AuditLogs;

public class AuditLogDto
{
    public long LogId { get; set; }

    public DateTime CreatedAt { get; set; }

    public int? UserId { get; set; }

    public string? UserName { get; set; }

    public string Action { get; set; } = string.Empty;

    public string? Module { get; set; }

    public int? RecordId { get; set; }

    public string? RecordName { get; set; }

    public string? OldValues { get; set; }

    public string? NewValues { get; set; }

    public string? IpAddress { get; set; }

    public string? UserAgent { get; set; }

    public string Status { get; set; } = "success";

    public string? Details { get; set; }
    public long TotalRecords { get; set; }
}