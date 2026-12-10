using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class LabourBill
{
    public int BillId { get; set; }

    public DateOnly? BillDate { get; set; }

    public int? SiteId { get; set; }

    public int? LabourId { get; set; }

    public string? Remark { get; set; }

    public string? BillPhotoUrl { get; set; }

    public virtual Labour? Labour { get; set; }

    public virtual ICollection<LabourBillItem> LabourBillItems { get; set; } = new List<LabourBillItem>();

    public virtual Site? Site { get; set; }
}
