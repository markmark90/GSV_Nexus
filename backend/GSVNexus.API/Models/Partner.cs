using System.ComponentModel.DataAnnotations;

namespace GSVNexus.API.Models;

public sealed class Partner
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(200)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string PartnerType { get; set; } = string.Empty;

    [MaxLength(32)]
    public string? TaxNumber { get; set; }

    [MaxLength(200)]
    public string? Address { get; set; }

    [MaxLength(20)]
    public string? PostalCode { get; set; }

    [MaxLength(100)]
    public string? City { get; set; }

    [Required]
    [MaxLength(100)]
    public string Country { get; set; } = "Hrvatska";

    [MaxLength(254)]
    public string? Email { get; set; }

    [MaxLength(50)]
    public string? Phone { get; set; }

    [MaxLength(34)]
    public string? Iban { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }

    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
