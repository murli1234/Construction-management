using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class FirmDto
{
    public int FirmId { get; set; }

    [Required(ErrorMessage = "Firm name is required")]
    [MaxLength(100, ErrorMessage = "Firm name can be maximum 100 characters")]
    public string? FirmName { get; set; }

    [MaxLength(200, ErrorMessage = "Address can be maximum 200 characters")]
    public string? FirmAddress { get; set; }

    [RegularExpression(@"^(\+91)?[0-9]{10}$", ErrorMessage = "Enter a valid 10 digit contact number (optionally with +91)")]
    [MaxLength(13, ErrorMessage = "Contact number can be maximum 13 characters")]
    public string? FirmContactNo { get; set; }

    [RegularExpression(@"^$|^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", ErrorMessage = "Enter a valid 15 character GST number")]
    [MaxLength(15, ErrorMessage = "GST number can be maximum 15 characters")]
    public string? GstNo { get; set; }
}