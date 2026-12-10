
using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class EmployeeDto
{
    public int EmployeeId { get; set; }
    public int? UserId { get; set; }

    [MaxLength(50, ErrorMessage = "Employee code can be maximum 50 characters")]
    public string? EmpCode { get; set; }

    [Required(ErrorMessage = "Employee name is required")]
    [MaxLength(100, ErrorMessage = "Employee name can be maximum 100 characters")]
    public string? FullName { get; set; }

    [MaxLength(13, ErrorMessage = "Contact number can be maximum 13 characters")]
    [RegularExpression(@"^(\+91)?[0-9]{10}$",
        ErrorMessage = "Enter a valid 10 digit contact number (optionally with +91)")]
    public string? ContactNo { get; set; }

    public DateOnly? JoiningDate { get; set; }

    [MaxLength(30, ErrorMessage = "Bank account number can be maximum 30 characters")]
    public string? BankAccountNo { get; set; }

    [MaxLength(11, ErrorMessage = "IFSC code can be maximum 11 characters")]
    public string? IfscCode { get; set; }

    [MaxLength(500, ErrorMessage = "Passbook URL can be maximum 500 characters")]
    public string? PassbookFileUrl { get; set; }
    [MaxLength(300)]
    public string? Address { get; set; }

    public string? PhotoFileUrl { get; set; }
}
