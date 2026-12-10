using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class WorkTypeDto
{
    public int WorkTypeId { get; set; }

    [Required(ErrorMessage = "Work type name is required")]
    [MaxLength(100, ErrorMessage = "Work type name can be maximum 100 characters")]
    public string WorkTypeName { get; set; } = string.Empty;
}