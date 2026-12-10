using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs.Auth;

// Pehla admin register
public class RegisterDto
{
    [MaxLength(50)] public string? LoginId { get; set; }
    [MaxLength(100)] public string? Email { get; set; }
    [MaxLength(100)] public string? FullName { get; set; }
    [MaxLength(72)] public string? Password { get; set; }
    [MaxLength(72)] public string? ConfirmPassword { get; set; }
}

// Login
public class LoginDto
{
    [MaxLength(50)] public string? LoginId { get; set; }
    [MaxLength(72)] public string? Password { get; set; }
}

// Login ke baad React ko jo milega (password ya hash kabhi nahi)
public class LoginResponseDto
{
    public string Token { get; set; } = "";
    public DateTime ExpiresAt { get; set; }
    public int UserId { get; set; }
    public string LoginId { get; set; } = "";
    public string FullName { get; set; } = "";
   
    public bool MustChangePassword { get; set; }
    public List<string> Permissions { get; set; } = new();
}

// Apna password badalna
public class ChangePasswordDto
{
    [MaxLength(72)] public string? OldPassword { get; set; }
    [MaxLength(72)] public string? NewPassword { get; set; }
    [MaxLength(72)] public string? ConfirmPassword { get; set; }
}

// Forgot password
public class ForgotPasswordDto
{
    [MaxLength(100)] public string? Email { get; set; }
}

// Reset password (email ke link ke token se)
public class ResetPasswordDto
{
    [MaxLength(200)] public string? Token { get; set; }
    [MaxLength(72)] public string? NewPassword { get; set; }
    [MaxLength(72)] public string? ConfirmPassword { get; set; }
}
// Database se aaya user (authentication details)
// Ye sirf server ke andar rehta hai, kabhi bahar nahi bheja jayega
public class AuthUser
{
    public int UserId { get; set; }
    public string LoginId { get; set; } = "";
    public string Email { get; set; } = "";
    public string FullName { get; set; } = "";
    public string PasswordHash { get; set; } = "";
   
    public int? EmployeeId { get; set; }
    public bool IsActive { get; set; }
    public int FailedAttempts { get; set; }
    public DateTime? LockedUntil { get; set; }
    public int TokenVersion { get; set; }
    public bool MustChangePassword { get; set; }
}