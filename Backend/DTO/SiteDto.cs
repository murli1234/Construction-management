using System.ComponentModel.DataAnnotations;

namespace ProjectAdvertex.DTOs;

public class SiteDto
{
    public int SiteId { get; set; }

    [Required(ErrorMessage = "Site name is required")]
    [MaxLength(100)]
    public string SiteName { get; set; } = string.Empty;
}