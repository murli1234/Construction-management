using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class LabourBillDto
{
    public int BillId { get; set; }

    public DateOnly? BillDate { get; set; }

    public int? SiteId { get; set; }

    public int? LabourId { get; set; }

    [MaxLength(500)]
    public string? Remark { get; set; }

    [MaxLength(1000)]
    public string? BillPhotoUrl { get; set; }
}