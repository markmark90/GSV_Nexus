using System.ComponentModel.DataAnnotations;

namespace GSVNexus.API.Models;

public sealed class DmsLocalUser
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string UserName { get; set; } = string.Empty;

    [Required]
    [MaxLength(200)]
    public string DisplayName { get; set; } = string.Empty;

    [Required]
    [MaxLength(1000)]
    public string PasswordHash { get; set; } = string.Empty;

    public bool HasUraPermission { get; set; }
    public bool IsAdministrator { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public ICollection<DmsLocalUserApplicationPermission> ApplicationPermissions { get; set; } = [];
}
