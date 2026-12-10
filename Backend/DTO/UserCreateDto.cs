namespace ProjectAdvertex.DTOs;

public class UserCreateDto
{
    public int EmployeeId { get; set; }

    public string LoginId { get; set; } = string.Empty;

    public string? Email { get; set; }

    public string Password { get; set; } = string.Empty;

    public bool MustChangePassword { get; set; } = true;
}