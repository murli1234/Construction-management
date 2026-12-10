using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class PaymentCreditDto
{
    public int CreditId { get; set; }

    public int? SupplierId { get; set; }

    public DateOnly? CreditDate { get; set; }

    public decimal? Amount { get; set; }

    [MaxLength(500)]
    public string? Remark { get; set; }

    public int? EmployeeId { get; set; }
}