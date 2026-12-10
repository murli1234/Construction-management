using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class Employee
{
    public int EmployeeId { get; set; }

    public string? EmpCode { get; set; }

    public string? FullName { get; set; }

    public string? ContactNo { get; set; }

    public DateOnly? JoiningDate { get; set; }

    public string? BankAccountNo { get; set; }

    public string? IfscCode { get; set; }

    public string? PassbookFileUrl { get; set; }

    public virtual ICollection<EmployeeAttendance> EmployeeAttendances { get; set; } = new List<EmployeeAttendance>();

    public virtual ICollection<Expense> Expenses { get; set; } = new List<Expense>();

    public virtual ICollection<PaymentCredit> PaymentCredits { get; set; } = new List<PaymentCredit>();

    public virtual ICollection<PettyCash> PettyCashes { get; set; } = new List<PettyCash>();
}
