using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class PaymentCredit
{
    public int CreditId { get; set; }

    public int? SupplierId { get; set; }

    public DateOnly? CreditDate { get; set; }

    public decimal? Amount { get; set; }

    public string? Remark { get; set; }

    public int? EmployeeId { get; set; }

    public virtual Employee? Employee { get; set; }

    public virtual Supplier? Supplier { get; set; }
}
