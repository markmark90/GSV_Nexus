using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GSVNexus.API.Migrations
{
    /// <inheritdoc />
    public partial class DmsInvoiceApprovalWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_DmsIncomingInvoices_SupplierOib_InvoiceNumber",
                table: "DmsIncomingInvoices");

            migrationBuilder.AddColumn<string>(
                name: "ApprovalComment",
                table: "DmsIncomingInvoices",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ApprovalDueDate",
                table: "DmsIncomingInvoices",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ApprovedAt",
                table: "DmsIncomingInvoices",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ApprovedBy",
                table: "DmsIncomingInvoices",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AssignedAt",
                table: "DmsIncomingInvoices",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AssignedBy",
                table: "DmsIncomingInvoices",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "AssignedToUserId",
                table: "DmsIncomingInvoices",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ContractReference",
                table: "DmsIncomingInvoices",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CostEstimateLine",
                table: "DmsIncomingInvoices",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "DmsCaseId",
                table: "DmsIncomingInvoices",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "DmsCategoryId",
                table: "DmsIncomingInvoices",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "DmsDocumentId",
                table: "DmsIncomingInvoices",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DocumentType",
                table: "DmsIncomingInvoices",
                type: "nvarchar(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "URA račun");

            migrationBuilder.AddColumn<decimal>(
                name: "PaidAmount",
                table: "DmsIncomingInvoices",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "PaidAt",
                table: "DmsIncomingInvoices",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "PartnerId",
                table: "DmsIncomingInvoices",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PaymentReference",
                table: "DmsIncomingInvoices",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PurchaseOrderReference",
                table: "DmsIncomingInvoices",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "ReverseCharge",
                table: "DmsIncomingInvoices",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.Sql("""
                UPDATE [DmsIncomingInvoices]
                SET [Status] = CASE [Status]
                    WHEN N'Zaprimljeno' THEN N'Pristiglo'
                    WHEN N'Na odobravanju' THEN N'Vraćeno'
                    WHEN N'Odobreno' THEN N'Ovjereno'
                    WHEN N'Knjiženje' THEN N'Za plaćanje'
                    WHEN N'Odbijeno' THEN N'Vraćeno'
                    ELSE [Status]
                END
                WHERE [Status] IN (
                    N'Zaprimljeno',
                    N'Na odobravanju',
                    N'Odobreno',
                    N'Knjiženje',
                    N'Odbijeno');
                """);

            migrationBuilder.CreateIndex(
                name: "IX_DmsIncomingInvoices_AssignedToUserId",
                table: "DmsIncomingInvoices",
                column: "AssignedToUserId");

            migrationBuilder.CreateIndex(
                name: "IX_DmsIncomingInvoices_DmsCaseId",
                table: "DmsIncomingInvoices",
                column: "DmsCaseId");

            migrationBuilder.CreateIndex(
                name: "IX_DmsIncomingInvoices_DmsCategoryId",
                table: "DmsIncomingInvoices",
                column: "DmsCategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_DmsIncomingInvoices_DmsDocumentId",
                table: "DmsIncomingInvoices",
                column: "DmsDocumentId");

            migrationBuilder.CreateIndex(
                name: "IX_DmsIncomingInvoices_PartnerId",
                table: "DmsIncomingInvoices",
                column: "PartnerId");

            migrationBuilder.CreateIndex(
                name: "IX_DmsIncomingInvoices_SupplierOib_InvoiceNumber",
                table: "DmsIncomingInvoices",
                columns: new[] { "SupplierOib", "InvoiceNumber" });

            migrationBuilder.AddForeignKey(
                name: "FK_DmsIncomingInvoices_DmsCases_DmsCaseId",
                table: "DmsIncomingInvoices",
                column: "DmsCaseId",
                principalTable: "DmsCases",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_DmsIncomingInvoices_DmsCategories_DmsCategoryId",
                table: "DmsIncomingInvoices",
                column: "DmsCategoryId",
                principalTable: "DmsCategories",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_DmsIncomingInvoices_DmsDocuments_DmsDocumentId",
                table: "DmsIncomingInvoices",
                column: "DmsDocumentId",
                principalTable: "DmsDocuments",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_DmsIncomingInvoices_DmsLocalUsers_AssignedToUserId",
                table: "DmsIncomingInvoices",
                column: "AssignedToUserId",
                principalTable: "DmsLocalUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_DmsIncomingInvoices_Partners_PartnerId",
                table: "DmsIncomingInvoices",
                column: "PartnerId",
                principalTable: "Partners",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_DmsIncomingInvoices_DmsCases_DmsCaseId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropForeignKey(
                name: "FK_DmsIncomingInvoices_DmsCategories_DmsCategoryId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropForeignKey(
                name: "FK_DmsIncomingInvoices_DmsDocuments_DmsDocumentId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropForeignKey(
                name: "FK_DmsIncomingInvoices_DmsLocalUsers_AssignedToUserId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropForeignKey(
                name: "FK_DmsIncomingInvoices_Partners_PartnerId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropIndex(
                name: "IX_DmsIncomingInvoices_AssignedToUserId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropIndex(
                name: "IX_DmsIncomingInvoices_DmsCaseId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropIndex(
                name: "IX_DmsIncomingInvoices_DmsCategoryId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropIndex(
                name: "IX_DmsIncomingInvoices_DmsDocumentId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropIndex(
                name: "IX_DmsIncomingInvoices_PartnerId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropIndex(
                name: "IX_DmsIncomingInvoices_SupplierOib_InvoiceNumber",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "ApprovalComment",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "ApprovalDueDate",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "ApprovedAt",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "ApprovedBy",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "AssignedAt",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "AssignedBy",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "AssignedToUserId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "ContractReference",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "CostEstimateLine",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "DmsCaseId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "DmsCategoryId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "DmsDocumentId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "DocumentType",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "PaidAmount",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "PaidAt",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "PartnerId",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "PaymentReference",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "PurchaseOrderReference",
                table: "DmsIncomingInvoices");

            migrationBuilder.DropColumn(
                name: "ReverseCharge",
                table: "DmsIncomingInvoices");

            migrationBuilder.CreateIndex(
                name: "IX_DmsIncomingInvoices_SupplierOib_InvoiceNumber",
                table: "DmsIncomingInvoices",
                columns: new[] { "SupplierOib", "InvoiceNumber" },
                unique: true);
        }
    }
}
