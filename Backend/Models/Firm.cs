using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class Firm
{
    public int FirmId { get; set; }

    public string? FirmName { get; set; }

    public string? FirmAddress { get; set; }

    public string? FirmContactNo { get; set; }

    public string? GstNo { get; set; }

    public virtual ICollection<SupplierPayment> SupplierPayments { get; set; } = new List<SupplierPayment>();
}