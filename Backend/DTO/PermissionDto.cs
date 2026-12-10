namespace ProjectAdvertex.DTOs;

public class PermissionDto
{
    public int PermissionId { get; set; }
    public string PermissionKey { get; set; } = string.Empty;
    public string Module { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
}