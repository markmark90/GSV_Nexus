using System.ComponentModel.DataAnnotations;

namespace GSVNexus.API.Models;

public sealed class DmsIncomingInvoice
{
    public Guid Id { get; set; }

    [Required]
    [MaxLength(50)]
    public string DocumentType { get; set; } = "URA račun";

    [Required]
    [MaxLength(100)]
    public string InvoiceNumber { get; set; } = string.Empty;

    [Required]
    [MaxLength(300)]
    public string SupplierName { get; set; } = string.Empty;

    [Required]
    [MaxLength(11)]
    public string SupplierOib { get; set; } = string.Empty;

    [MaxLength(34)]
    public string? Iban { get; set; }

    [MaxLength(100)]
    public string? PaymentReference { get; set; }

    public DateTime InvoiceDate { get; set; }
    public DateTime DueDate { get; set; }
    public decimal NetAmount { get; set; }
    public decimal VatAmount { get; set; }
    public decimal GrossAmount { get; set; }
    public decimal? PaidAmount { get; set; }
    public DateTime? PaidAt { get; set; }

    public Guid? PartnerId { get; set; }
    public Partner? Partner { get; set; }

    public Guid? AssignedToUserId { get; set; }

    [MaxLength(100)]
    public string? ProjectCode { get; set; }

    [MaxLength(100)]
    public string? CostPlaceCode { get; set; }

    [Required]
    [MaxLength(50)]
    public string Status { get; set; } = "Zaprimljeno";

    [MaxLength(200)]
    public string? AssignedTo { get; set; }

    [MaxLength(200)]
    public string? AssignedBy { get; set; }

    public DateTime? AssignedAt { get; set; }
    public DateTime? ApprovalDueDate { get; set; }

    [MaxLength(200)]
    public string? ApprovedBy { get; set; }

    public DateTime? ApprovedAt { get; set; }

    [MaxLength(2000)]
    public string? ApprovalComment { get; set; }

    [MaxLength(100)]
    public string? CostEstimateLine { get; set; }

    [MaxLength(200)]
    public string? ContractReference { get; set; }

    [MaxLength(200)]
    public string? PurchaseOrderReference { get; set; }

    public bool ReverseCharge { get; set; }

    public Guid? DmsCategoryId { get; set; }
    public DmsCategory? DmsCategory { get; set; }

    public Guid? DmsDocumentId { get; set; }
    public DmsDocument? DmsDocument { get; set; }

    public Guid? DmsCaseId { get; set; }
    public DmsCase? DmsCase { get; set; }

    [MaxLength(200)]
    public string? Source { get; set; }

    [MaxLength(500)]
    public string? StoragePath { get; set; }

    [MaxLength(2000)]
    public string? Note { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
