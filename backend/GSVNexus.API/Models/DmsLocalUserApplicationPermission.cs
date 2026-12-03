namespace GSVNexus.API.Models;

public sealed class DmsLocalUserApplicationPermission
{
    public Guid UserId { get; set; }
    public string ApplicationKey { get; set; } = string.Empty;
    public DmsLocalUser User { get; set; } = null!;
}
