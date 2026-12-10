
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace ProjectAdvertex.DTOs;

public class EmployeeRegistrationDto
{
    // Employee Details
    [Required(ErrorMessage = "Employee code is required")]
    [MaxLength(50)]
    public string EmpCode { get; set; } = string.Empty;

    [Required(ErrorMessage = "Employee name is required")]
    [MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [RegularExpression(
        @"^(\+91)?[0-9]{10}$",
        ErrorMessage = "Enter a valid 10 digit contact number (optionally with +91)")]
    [MaxLength(13)]
    public string? ContactNo { get; set; }

    public DateOnly? JoiningDate { get; set; }

    [MaxLength(300)]
    public string? Address { get; set; }

    // Bank Details
    [MaxLength(30)]
    public string? BankAccountNo { get; set; }

    [MaxLength(11)]
    public string? IfscCode { get; set; }

    // Login Details
    [Required(ErrorMessage = "Login ID is required")]
    [MaxLength(100)]
    public string LoginId { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required")]
    [EmailAddress(ErrorMessage = "Enter a valid email address")]
    [MaxLength(200)]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required")]
    [MinLength(8, ErrorMessage = "Password must be at least 8 characters")]
    [MaxLength(100)]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "Confirm password is required")]
    [Compare(nameof(Password), ErrorMessage = "Passwords do not match")]
    public string ConfirmPassword { get; set; } = string.Empty;

    // Uploaded Files
    public IFormFile? PhotoFile { get; set; }

    public IFormFile? PassbookFile { get; set; }
}
