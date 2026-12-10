using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class PettyCash
{
    public int PettyCashId { get; set; }

    public int? EmployeeId { get; set; }

    public decimal? Credit { get; set; }

    public decimal? Debit { get; set; }

    public decimal? Remaining { get; set; }

    public virtual Employee? Employee { get; set; }
}
