using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class Expense
{
    public int ExpenseId { get; set; }

    public DateOnly? ExpenseDate { get; set; }

    public int? SiteId { get; set; }

    public int? CategoryId { get; set; }

    public int? LabourId { get; set; }

    public decimal? Amount { get; set; }

    public string? Remark { get; set; }

    public int? PaidByEmployeeId { get; set; }

    public virtual ExpenseCategory? Category { get; set; }

    public virtual Labour? Labour { get; set; }

    public virtual Employee? PaidByEmployee { get; set; }

    public virtual Site? Site { get; set; }
}
