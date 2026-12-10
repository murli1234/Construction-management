using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class LabourDto
{
    public int LabourId { get; set; }

    [MaxLength(50)]
    public string? LabourName { get; set; }

    public DateOnly? RegistrationDate { get; set; }

    [MaxLength(13)]
    [RegularExpression(
        @"^(\+91)?[0-9]{10}$",
        ErrorMessage = "Enter a valid 10 digit mobile number (optionally with +91)")]
    public string? Mobile { get; set; }
}