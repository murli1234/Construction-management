using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class SupplierDto
{
    public int SupplierId { get; set; }

    [Required(ErrorMessage = "Supplier name is required")]
    [MaxLength(50, ErrorMessage = "Supplier name can be maximum 50 characters")]
    public string? SupplierName { get; set; }

    [MaxLength(200, ErrorMessage = "Address can be maximum 200 characters")]
    public string? SupplierAddress { get; set; }

    [RegularExpression(@"^(\+91)?[0-9]{10}$", ErrorMessage = "Enter a valid 10 digit contact number (optionally with +91)")]
    [MaxLength(13, ErrorMessage = "Contact number can be maximum 13 characters")]
    public string? SupplierContactNo { get; set; }

    [RegularExpression(@"^$|^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$", ErrorMessage = "Enter a valid GST number")]
    [MaxLength(15, ErrorMessage = "GST number can be maximum 15 characters")]
    public string? GstNo { get; set; }
}