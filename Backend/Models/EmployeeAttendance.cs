using System;
using System.Collections.Generic;

namespace ProjectAdvertex.Models;

public partial class EmployeeAttendance
{
    public int AttendanceId { get; set; }

    public int? EmployeeId { get; set; }

    public DateOnly? AttendanceDate { get; set; }

    public string? Status { get; set; }

    public virtual Employee? Employee { get; set; }
}
