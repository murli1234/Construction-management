using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class Supplier
{
    public int SupplierId { get; set; }

    public string? SupplierName { get; set; }

    public string? SupplierAddress { get; set; }

    public string? SupplierContactNo { get; set; }

    public virtual ICollection<PaymentCredit> PaymentCredits { get; set; } = new List<PaymentCredit>();

    public virtual ICollection<SupplierPayment> SupplierPayments { get; set; } = new List<SupplierPayment>();
}