using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class ExpenseCategoryDto
{
    public int CategoryId { get; set; }

    [MaxLength(50, ErrorMessage = "Category name can be maximum 50 characters")]
    public string? CategoryName { get; set; }
}