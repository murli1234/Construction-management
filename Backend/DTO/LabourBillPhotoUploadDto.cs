
using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Http;

namespace ProjectAdvertex.DTOs;

public class LabourBillPhotoUploadDto
{
    [Range(1, int.MaxValue, ErrorMessage = "Valid bill ID is required.")]
    public int BillId { get; set; }

    [Required(ErrorMessage = "Bill photo is required.")]
    public IFormFile? BillPhoto { get; set; }
}
