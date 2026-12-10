namespace ProjectAdvertex.DTOs;

public class PettyCashDto
{
    public int PettyCashId { get; set; }

    public int? EmployeeId { get; set; }

    public decimal? Credit { get; set; }

    public decimal? Debit { get; set; }

    public decimal? Remaining { get; set; }
}