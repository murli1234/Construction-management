
using Microsoft.AspNetCore.Http;
using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class EmployeeFileUploadDto
{
    [Required]
    [Range(1, int.MaxValue, ErrorMessage = "Valid employee ID is required")]
    public int EmployeeId { get; set; }

    public IFormFile? PhotoFile { get; set; }

    public IFormFile? PassbookFile { get; set; }
}
