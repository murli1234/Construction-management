using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class Labour
{
    public int LabourId { get; set; }


    public string? LabourName { get; set; }

    public DateOnly? RegistrationDate { get; set; }

    public string? Mobile { get; set; }

    public virtual ICollection<Expense> Expenses { get; set; } = new List<Expense>();

    public virtual ICollection<LabourBill> LabourBills { get; set; } = new List<LabourBill>();
}
