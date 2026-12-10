using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class ExpenseDto
{
    public int ExpenseId { get; set; }

    public DateOnly? ExpenseDate { get; set; }

    public int? SiteId { get; set; }

    public int? CategoryId { get; set; }

    public int? LabourId { get; set; }

    public decimal? Amount { get; set; }

    [MaxLength(500, ErrorMessage = "Remark can be maximum 500 characters")]
    public string? Remark { get; set; }

    public int? PaidByEmployeeId { get; set; }
}