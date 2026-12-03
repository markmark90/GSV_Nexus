namespace GSVNexus.API.Models;

public static class DmsApplicationPermissionKeys
{
    public const string Dashboard = "dashboard";
    public const string Dms = "dms";
    public const string Finance = "finance";
    public const string EInvoices = "e-invoices";
    public const string ConstructionSites = "construction-sites";
    public const string HumanResources = "human-resources";
    public const string Materials = "materials";
    public const string Partners = "partners";
    public const string Workflow = "workflow";
    public const string Reports = "reports";
    public const string Integrations = "integrations";
    public const string AiAgent = "ai-agent";

    public static readonly string[] All =
    [
        Dashboard,
        Dms,
        Finance,
        EInvoices,
        ConstructionSites,
        HumanResources,
        Materials,
        Partners,
        Workflow,
        Reports,
        Integrations,
        AiAgent,
    ];

    public static bool Contains(string key) =>
        All.Contains(key, StringComparer.Ordinal);
}
