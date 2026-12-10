namespace ProjectAdvertex.DTOs;

public class LabourBillItemDto
{
    public int ItemId { get; set; }

    public int? BillId { get; set; }

    public int? WorkTypeId { get; set; }

    public decimal? Quantity { get; set; }

    public decimal? Rate { get; set; }

    public decimal? Amount { get; set; }
}