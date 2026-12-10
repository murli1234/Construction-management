using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class LabourBillItem
{
    public int ItemId { get; set; }

    public int? BillId { get; set; }

    public int? WorkTypeId { get; set; }

    public decimal? Quantity { get; set; }

    public decimal? Rate { get; set; }

    public decimal? Amount { get; set; }

    public virtual LabourBill? Bill { get; set; }

    public virtual WorkType? WorkType { get; set; }
}
