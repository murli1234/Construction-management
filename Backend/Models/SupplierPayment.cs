using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class SupplierPayment
{
    public int PaymentId { get; set; }

    public int? SupplierId { get; set; }

    public DateOnly? PaymentDate { get; set; }

    public decimal? Amount { get; set; }

    public int? FirmId { get; set; }

    public virtual Firm? Firm { get; set; }

    public virtual Supplier? Supplier { get; set; }
}
