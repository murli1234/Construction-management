namespace ProjectAdvertex.DTOs;

public class SupplierPaymentDto
{
    public int PaymentId { get; set; }

    public int SupplierId { get; set; }

    public string? SupplierName { get; set; }

    public DateTime PaymentDate { get; set; }

    public decimal Amount { get; set; }

    public int FirmId { get; set; }

    public string? FirmName { get; set; }
}