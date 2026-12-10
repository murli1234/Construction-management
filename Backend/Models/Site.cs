using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class Site
{
    public int SiteId { get; set; }

    public string? SiteName { get; set; }

    public virtual ICollection<Expense> Expenses { get; set; } = new List<Expense>();

    public virtual ICollection<LabourBill> LabourBills { get; set; } = new List<LabourBill>();
}
