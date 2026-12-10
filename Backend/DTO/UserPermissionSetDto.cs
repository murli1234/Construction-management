namespace ProjectAdvertex.DTOs;

public class UserPermissionSetDto
{
    public int UserId { get; set; }

    public int PermissionId { get; set; }

    public bool? IsAllowed { get; set; }
}