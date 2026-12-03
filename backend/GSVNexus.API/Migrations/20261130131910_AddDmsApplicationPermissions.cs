using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GSVNexus.API.Migrations
{
    /// <inheritdoc />
    public partial class AddDmsApplicationPermissions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "DmsLocalUserApplicationPermissions",
                columns: table => new
                {
                    UserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ApplicationKey = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DmsLocalUserApplicationPermissions", x => new { x.UserId, x.ApplicationKey });
                    table.ForeignKey(
                        name: "FK_DmsLocalUserApplicationPermissions_DmsLocalUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "DmsLocalUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.Sql("""
                INSERT INTO [DmsLocalUserApplicationPermissions] ([UserId], [ApplicationKey])
                SELECT [user].[Id], [application].[ApplicationKey]
                FROM [DmsLocalUsers] AS [user]
                CROSS JOIN (VALUES
                    (N'dashboard'),
                    (N'finance'),
                    (N'e-invoices'),
                    (N'construction-sites'),
                    (N'partners'),
                    (N'workflow'),
                    (N'reports'),
                    (N'integrations'),
                    (N'ai-agent')
                ) AS [application]([ApplicationKey]);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DmsLocalUserApplicationPermissions");
        }
    }
}
