using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class EmployeeAttendanceDto
{
    public int AttendanceId { get; set; }

    public int? EmployeeId { get; set; }

    public DateOnly? AttendanceDate { get; set; }

    [MaxLength(10)]
    public string? Status { get; set; }
}