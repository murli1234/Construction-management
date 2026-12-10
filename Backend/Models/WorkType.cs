using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class WorkType
{
    public int WorkTypeId { get; set; }

    public string? WorkTypeName { get; set; }

    public virtual ICollection<LabourBillItem> LabourBillItems { get; set; } = new List<LabourBillItem>();
}
