
using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class AdminResetPasswordDto
{
    [Required]
    [Range(1, int.MaxValue, ErrorMessage = "Valid user ID is required.")]
    public int UserId { get; set; }

    [Required(ErrorMessage = "New password is required.")]
    [StringLength(72, MinimumLength = 8)]
    public string? NewPassword { get; set; }

    [Required(ErrorMessage = "Confirm password is required.")]
    [StringLength(72, MinimumLength = 8)]
    public string? ConfirmPassword { get; set; }
}
