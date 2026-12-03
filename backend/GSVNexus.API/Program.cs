using GSVNexus.API.Data;
using GSVNexus.API.Models;
using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddOpenApi();
builder.Services.AddDbContext<GSVNexusDbContext>(options =>
    options.UseSqlServer(
        builder.Configuration.GetConnectionString("DefaultConnection")));
builder.Services.AddScoped<IPasswordHasher<DmsLocalUser>, PasswordHasher<DmsLocalUser>>();
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "GSVNexus.Auth";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
        options.Events.OnValidatePrincipal = async context =>
        {
            var userIdValue = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!Guid.TryParse(userIdValue, out var userId))
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync();
                return;
            }

            var db = context.HttpContext.RequestServices.GetRequiredService<GSVNexusDbContext>();
            var user = await db.DmsLocalUsers
                .AsNoTracking()
                .Include(item => item.ApplicationPermissions)
                .FirstOrDefaultAsync(item => item.Id == userId && item.IsActive);
            if (user is null)
            {
                context.RejectPrincipal();
                await context.HttpContext.SignOutAsync();
                return;
            }

            context.ReplacePrincipal(CreateUserPrincipal(user));
        };
    });
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("UraManage", policy =>
        policy.RequireAuthenticatedUser().RequireAssertion(context =>
            context.User.IsInRole("Administrator")
            || (context.User.HasClaim("application", DmsApplicationPermissionKeys.Dms)
                && context.User.HasClaim("permission", "ura.manage"))));
    options.AddPolicy("Administrator", policy =>
        policy.RequireAuthenticatedUser().RequireRole("Administrator"));
    foreach (var applicationKey in DmsApplicationPermissionKeys.All)
    {
        options.AddPolicy($"Application:{applicationKey}", policy =>
            policy.RequireAuthenticatedUser().RequireAssertion(context =>
                context.User.IsInRole("Administrator")
                || context.User.HasClaim("application", applicationKey)));
    }
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
        policy.WithOrigins("http://localhost:5173", "http://127.0.0.1:5173")
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials());
});

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseCors("Frontend");
app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<GSVNexusDbContext>();
    await db.Database.MigrateAsync();

    if (!await db.DmsLocalUsers.AnyAsync())
    {
        var bootstrapUserName = builder.Configuration["BootstrapAdmin:Username"];
        var bootstrapPassword = builder.Configuration["BootstrapAdmin:Password"];
        if (string.IsNullOrWhiteSpace(bootstrapUserName)
            != string.IsNullOrWhiteSpace(bootstrapPassword))
        {
            throw new InvalidOperationException(
                "BootstrapAdmin:Username and BootstrapAdmin:Password must both be configured.");
        }

        if (!string.IsNullOrWhiteSpace(bootstrapUserName)
            && !string.IsNullOrWhiteSpace(bootstrapPassword))
        {
            if (bootstrapPassword.Length < 12 || bootstrapPassword.Length > 200)
            {
                throw new InvalidOperationException(
                    "BootstrapAdmin:Password must be between 12 and 200 characters.");
            }

            if (bootstrapUserName.Trim().Length > 100)
            {
                throw new InvalidOperationException(
                    "BootstrapAdmin:Username must not exceed 100 characters.");
            }

            var bootstrapDisplayName = builder.Configuration["BootstrapAdmin:DisplayName"]?.Trim()
                is { Length: > 0 } displayName
                    ? displayName
                    : bootstrapUserName.Trim();
            if (bootstrapDisplayName.Length > 200)
            {
                throw new InvalidOperationException(
                    "BootstrapAdmin:DisplayName must not exceed 200 characters.");
            }

            var bootstrapAdmin = new DmsLocalUser
            {
                UserName = bootstrapUserName.Trim(),
                DisplayName = bootstrapDisplayName,
                IsAdministrator = true,
                HasUraPermission = true,
            };
            var passwordHasher = scope.ServiceProvider
                .GetRequiredService<IPasswordHasher<DmsLocalUser>>();
            bootstrapAdmin.PasswordHash = passwordHasher.HashPassword(bootstrapAdmin, bootstrapPassword);
            db.DmsLocalUsers.Add(bootstrapAdmin);
            await db.SaveChangesAsync();
            app.Logger.LogInformation("The initial local administrator account was created.");
        }
        else
        {
            app.Logger.LogWarning(
                "No local accounts exist. Configure BootstrapAdmin:Username and BootstrapAdmin:Password to create the initial administrator.");
        }
    }
}

app.MapGet("/api/auth/status", async (GSVNexusDbContext db) =>
    Results.Ok(new { HasAccounts = await db.DmsLocalUsers.AnyAsync() }));

app.MapPost("/api/auth/login", async (
    DmsLocalLoginRequest request,
    HttpContext httpContext,
    GSVNexusDbContext db,
    IPasswordHasher<DmsLocalUser> passwordHasher) =>
{
    if (string.IsNullOrWhiteSpace(request.UserName)
        || string.IsNullOrWhiteSpace(request.Password))
    {
        return Results.Unauthorized();
    }

    var user = await db.DmsLocalUsers
        .Include(item => item.ApplicationPermissions)
        .FirstOrDefaultAsync(item =>
            item.UserName == request.UserName.Trim() && item.IsActive);
    if (user is null
        || passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password)
            == PasswordVerificationResult.Failed)
    {
        return Results.Unauthorized();
    }

    var principal = CreateUserPrincipal(user);
    await httpContext.SignInAsync(
        CookieAuthenticationDefaults.AuthenticationScheme,
        principal,
        new AuthenticationProperties { IsPersistent = false });

    return Results.Ok(ToLocalUserResponse(user));
});

app.MapGet("/api/auth/me", async (ClaimsPrincipal principal, GSVNexusDbContext db) =>
{
    var id = principal.FindFirstValue(ClaimTypes.NameIdentifier);
    if (!Guid.TryParse(id, out var userId))
    {
        return Results.Unauthorized();
    }

    var user = await db.DmsLocalUsers
        .AsNoTracking()
        .Include(item => item.ApplicationPermissions)
        .FirstOrDefaultAsync(item => item.Id == userId && item.IsActive);
    return user is null
        ? Results.Unauthorized()
        : Results.Ok(ToLocalUserResponse(user));
}).RequireAuthorization();

app.MapPost("/api/auth/logout", async (HttpContext httpContext) =>
{
    await httpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/admin/users", async (GSVNexusDbContext db) =>
{
    var users = await db.DmsLocalUsers
        .AsNoTracking()
        .Include(item => item.ApplicationPermissions)
        .OrderBy(item => item.DisplayName)
        .ToListAsync();

    return Results.Ok(users.Select(ToLocalUserResponse).ToArray());
}).RequireAuthorization("Administrator");

app.MapPost("/api/admin/users", async (
    DmsCreateLocalUserRequest request,
    GSVNexusDbContext db,
    IPasswordHasher<DmsLocalUser> passwordHasher) =>
{
    if (string.IsNullOrWhiteSpace(request.UserName)
        || string.IsNullOrWhiteSpace(request.DisplayName)
        || string.IsNullOrWhiteSpace(request.Password)
        || request.UserName.Trim().Length > 100
        || request.DisplayName.Trim().Length > 200
        || request.Password.Length > 200)
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["user"] = ["Korisničko ime i ime su obavezni i ne smiju biti dulji od 100, odnosno 200 znakova."],
            ["password"] = ["Lozinka je obavezna i ne smije biti dulja od 200 znakova."]
        });
    }

    if (request.Password.Length < 12)
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["password"] = ["Lozinka mora imati najmanje 12 znakova."]
        });
    }

    if (!TryNormalizeApplicationPermissionKeys(request.ApplicationPermissions, out var permissionKeys))
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["applicationPermissions"] = ["Jedna ili više odabranih aplikacija nije valjana."]
        });
    }

    var userName = request.UserName.Trim();
    if (await db.DmsLocalUsers.AnyAsync(item => item.UserName == userName))
    {
        return Results.Conflict(new { message = "Korisničko ime već postoji." });
    }

    if (request.IsAdministrator)
    {
        permissionKeys = DmsApplicationPermissionKeys.All;
    }
    else if (request.HasUraPermission)
    {
        permissionKeys = permissionKeys
            .Append(DmsApplicationPermissionKeys.Dms)
            .Distinct(StringComparer.Ordinal)
            .ToArray();
    }

    var newUser = new DmsLocalUser
    {
        UserName = userName,
        DisplayName = request.DisplayName.Trim(),
        HasUraPermission = request.HasUraPermission || request.IsAdministrator,
        IsAdministrator = request.IsAdministrator,
        ApplicationPermissions = permissionKeys
            .Select(applicationKey => new DmsLocalUserApplicationPermission
            {
                ApplicationKey = applicationKey,
            })
            .ToList(),
    };
    newUser.PasswordHash = passwordHasher.HashPassword(newUser, request.Password);
    db.DmsLocalUsers.Add(newUser);
    await db.SaveChangesAsync();

    return Results.Created(
        $"/api/admin/users/{newUser.Id}",
        ToLocalUserResponse(newUser));
}).RequireAuthorization("Administrator");

app.MapPut("/api/admin/users/{id:guid}/permissions", async (
    Guid id,
    DmsUpdateLocalUserRequest request,
    ClaimsPrincipal currentUser,
    GSVNexusDbContext db) =>
{
    var user = await db.DmsLocalUsers
        .Include(item => item.ApplicationPermissions)
        .FirstOrDefaultAsync(item => item.Id == id);
    if (user is null)
    {
        return Results.NotFound();
    }

    if (!TryNormalizeApplicationPermissionKeys(request.ApplicationPermissions, out var permissionKeys))
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["applicationPermissions"] = ["Jedna ili više odabranih aplikacija nije valjana."]
        });
    }

    if (Guid.TryParse(currentUser.FindFirstValue(ClaimTypes.NameIdentifier), out var currentUserId)
        && currentUserId == user.Id
        && !request.IsActive)
    {
        return Results.Conflict(new { message = "Ne možete deaktivirati vlastiti korisnički račun." });
    }

    if (user.IsAdministrator && user.IsActive
        && (!request.IsActive || !request.IsAdministrator)
        && await db.DmsLocalUsers.CountAsync(item => item.IsAdministrator && item.IsActive) <= 1)
    {
        return Results.Conflict(new { message = "Mora ostati barem jedan aktivan administrator." });
    }

    if (request.IsAdministrator)
    {
        permissionKeys = DmsApplicationPermissionKeys.All;
    }
    else if (request.HasUraPermission)
    {
        permissionKeys = permissionKeys
            .Append(DmsApplicationPermissionKeys.Dms)
            .Distinct(StringComparer.Ordinal)
            .ToArray();
    }

    var requestedPermissions = permissionKeys.ToHashSet(StringComparer.Ordinal);
    var removedPermissions = user.ApplicationPermissions
        .Where(item => !requestedPermissions.Contains(item.ApplicationKey))
        .ToArray();
    db.DmsLocalUserApplicationPermissions.RemoveRange(removedPermissions);
    foreach (var removedPermission in removedPermissions)
    {
        user.ApplicationPermissions.Remove(removedPermission);
    }

    foreach (var applicationKey in permissionKeys.Except(
        user.ApplicationPermissions.Select(item => item.ApplicationKey),
        StringComparer.Ordinal))
    {
        user.ApplicationPermissions.Add(new DmsLocalUserApplicationPermission
        {
            UserId = user.Id,
            ApplicationKey = applicationKey,
        });
    }

    user.HasUraPermission = request.HasUraPermission || request.IsAdministrator;
    user.IsAdministrator = request.IsAdministrator;
    user.IsActive = request.IsActive;
    await db.SaveChangesAsync();

    return Results.Ok(ToLocalUserResponse(user));
}).RequireAuthorization("Administrator");

app.MapGet("/api/partners", async (GSVNexusDbContext db) =>
    Results.Ok(await db.Partners
        .AsNoTracking()
        .OrderBy(item => item.Name)
        .ToArrayAsync()))
    .RequireAuthorization("Application:partners");

app.MapPost("/api/partners", async (
    CreatePartnerRequest request,
    GSVNexusDbContext db) =>
{
    var (partner, errors) = NormalizeAndValidatePartner(request);
    if (errors.Count > 0) return Results.ValidationProblem(errors);

    if (partner!.TaxNumber is not null
        && await db.Partners.AnyAsync(item => item.TaxNumber == partner.TaxNumber))
    {
        return Results.Conflict(new { message = "Partner s ovim OIB-om / PDV ID-om već postoji." });
    }

    db.Partners.Add(partner);
    await db.SaveChangesAsync();
    return Results.Created($"/api/partners/{partner.Id}", partner);
}).RequireAuthorization("Application:partners");

app.MapPut("/api/partners/{id:guid}", async (
    Guid id,
    CreatePartnerRequest request,
    GSVNexusDbContext db) =>
{
    var existingPartner = await db.Partners.FindAsync(id);
    if (existingPartner is null) return Results.NotFound();

    var (updatedPartner, errors) = NormalizeAndValidatePartner(request);
    if (errors.Count > 0) return Results.ValidationProblem(errors);

    if (updatedPartner!.TaxNumber is not null
        && await db.Partners.AnyAsync(item =>
            item.Id != id && item.TaxNumber == updatedPartner.TaxNumber))
    {
        return Results.Conflict(new { message = "Partner s ovim OIB-om / PDV ID-om već postoji." });
    }

    existingPartner.Name = updatedPartner.Name;
    existingPartner.PartnerType = updatedPartner.PartnerType;
    existingPartner.TaxNumber = updatedPartner.TaxNumber;
    existingPartner.Address = updatedPartner.Address;
    existingPartner.PostalCode = updatedPartner.PostalCode;
    existingPartner.City = updatedPartner.City;
    existingPartner.Country = updatedPartner.Country;
    existingPartner.Email = updatedPartner.Email;
    existingPartner.Phone = updatedPartner.Phone;
    existingPartner.Iban = updatedPartner.Iban;
    existingPartner.Notes = updatedPartner.Notes;
    existingPartner.UpdatedAt = DateTime.UtcNow;

    await db.SaveChangesAsync();
    return Results.Ok(existingPartner);
}).RequireAuthorization("Application:partners");

app.MapDelete("/api/partners/{id:guid}", async (
    Guid id,
    GSVNexusDbContext db) =>
{
    var partner = await db.Partners.FindAsync(id);
    if (partner is null) return Results.NotFound();

    db.Partners.Remove(partner);
    await db.SaveChangesAsync();
    return Results.NoContent();
}).RequireAuthorization("Application:partners");

app.MapGet("/api/health", async (GSVNexusDbContext db) =>
{
    var canConnect = await db.Database.CanConnectAsync();

    return canConnect
        ? Results.Ok(new HealthStatus(
            "Healthy",
            "GSVNexus",
            DateTime.UtcNow))
        : Results.Json(
            new HealthStatus("Unavailable", "GSVNexus", DateTime.UtcNow),
            statusCode: StatusCodes.Status503ServiceUnavailable);
});

app.MapGet("/api/dms/cases", async (
    GSVNexusDbContext db,
    string? search,
    string? status,
    string? section) =>
{
    var query = db.DmsCases.AsNoTracking();

    if (!string.IsNullOrWhiteSpace(search))
    {
        var term = search.Trim();
        query = query.Where(item =>
            item.Title.Contains(term)
            || item.CaseNumber.Contains(term)
            || item.DocumentTypeCode.Contains(term)
            || (item.ProjectCode != null && item.ProjectCode.Contains(term)));
    }

    if (!string.IsNullOrWhiteSpace(status))
    {
        query = query.Where(item => item.Status == status);
    }

    if (!string.IsNullOrWhiteSpace(section))
    {
        query = section switch
        {
            "Ulazna dokumentacija" => query.Where(item => item.Status == "Zaprimljeno"),
            "Razvrstavanje" => query.Where(item => item.Status == "Evidentirano"),
            "Na odobrenje" => query.Where(item =>
                item.Status == "Na odobravanju"
                || item.Status == "Odobreno s primjedbama"),
            "Moji zadaci" => query.Where(item =>
                item.AssignedTo == "Marko Markešić"
                || item.AssignedRole == "Administrator"),
            "Arhiva i verzije" => query.Where(item =>
                item.Status == "Arhivirano"
                || item.Status == "Distribuirano"),
            _ => query
        };
    }

    var cases = await query
        .OrderByDescending(item => item.CreatedAt)
        .Select(item => new
        {
            item.Id,
            item.CaseNumber,
            item.Title,
            item.DocumentTypeCode,
            item.ProjectCode,
            item.Status,
            item.CurrentStep,
            item.AssignedRole,
            item.AssignedTo,
            item.DueAt,
            item.CreatedAt,
        })
        .ToListAsync();

    return Results.Ok(cases);
}).RequireAuthorization("Application:dms");

app.MapGet("/api/dms/summary", async (
    ClaimsPrincipal currentUser,
    GSVNexusDbContext db) =>
{
    var now = DateTime.UtcNow;
    var currentUserId = Guid.TryParse(
        currentUser.FindFirstValue(ClaimTypes.NameIdentifier),
        out var userId)
        ? userId
        : (Guid?)null;
    var monthStart = new DateTime(now.Year, now.Month, 1, 0, 0, 0, DateTimeKind.Utc);
    var summary = new
    {
        Total = await db.DmsIncomingInvoices.CountAsync(),
        AddedThisMonth = await db.DmsIncomingInvoices.CountAsync(item => item.CreatedAt >= monthStart),
        AwaitingApproval = await db.DmsIncomingInvoices.CountAsync(item =>
            item.Status == "Na ovjeri"
            && currentUserId != null
            && item.AssignedToUserId == currentUserId),
        Received = await db.DmsIncomingInvoices.CountAsync(item =>
            item.Status == "Pristiglo" || item.Status == "Vraćeno"),
        Sorting = await db.DmsIncomingInvoices.CountAsync(item =>
            item.Status == "OCR provjera"
            || item.Status == "Provjera"
            || item.Status == "Dodjela"),
        MyTasks = await db.DmsIncomingInvoices.CountAsync(item =>
            item.Status == "Ovjereno"
            || item.Status == "Za plaćanje"
            || item.Status == "Plaćeno"),
        Archived = await db.DmsIncomingInvoices.CountAsync(item => item.Status == "Arhivirano"),
    };

    return Results.Ok(summary);
}).RequireAuthorization("Application:dms");

app.MapGet("/api/dms/ura", async (
    GSVNexusDbContext db,
    ClaimsPrincipal currentUser,
    string? search,
    string? status,
    string? section) =>
{
    var query = db.DmsIncomingInvoices.AsNoTracking();
    var currentUserId = Guid.TryParse(
        currentUser.FindFirstValue(ClaimTypes.NameIdentifier),
        out var userId)
        ? userId
        : (Guid?)null;

    if (!string.IsNullOrWhiteSpace(search))
    {
        var term = search.Trim();
        query = query.Where(item =>
            item.InvoiceNumber.Contains(term)
            || item.SupplierName.Contains(term)
            || item.SupplierOib.Contains(term)
            || (item.ProjectCode != null && item.ProjectCode.Contains(term)));
    }

    if (!string.IsNullOrWhiteSpace(status))
    {
        query = query.Where(item => item.Status == status);
    }

    if (!string.IsNullOrWhiteSpace(section))
    {
        query = section switch
        {
            "Ulazna pošta" => query.Where(item =>
                item.Status == "Pristiglo" || item.Status == "Vraćeno"),
            "Za OCR provjeru" => query.Where(item =>
                item.Status == "Pristiglo"
                || item.Status == "OCR provjera"),
            "Za dodjelu projekta" => query.Where(item =>
                item.Status == "Provjera"
                || item.Status == "Dodjela"),
            "Moje ovjere" => query.Where(item =>
                item.Status == "Na ovjeri"
                && currentUserId != null
                && item.AssignedToUserId == currentUserId),
            "Odobreno za plaćanje" => query.Where(item =>
                item.Status == "Ovjereno"
                || item.Status == "Za plaćanje"
                || item.Status == "Plaćeno"),
            "Arhiva" => query.Where(item => item.Status == "Arhivirano"),
            _ => query
        };
    }

    var invoices = await query
        .OrderByDescending(item => item.CreatedAt)
        .ToListAsync();

    return Results.Ok(invoices);
}).RequireAuthorization("Application:dms");

app.MapGet("/api/dms/inbox/lookups", async (GSVNexusDbContext db) =>
{
    var partners = await db.Partners
        .AsNoTracking()
        .Where(item => item.IsActive)
        .OrderBy(item => item.Name)
        .Select(item => new { item.Id, item.Name, item.TaxNumber })
        .ToArrayAsync();
    var approvers = await db.DmsLocalUsers
        .AsNoTracking()
        .Where(item => item.IsActive
            && (item.IsAdministrator
                || item.HasUraPermission
                || item.ApplicationPermissions.Any(permission =>
                    permission.ApplicationKey == DmsApplicationPermissionKeys.Dms)))
        .OrderBy(item => item.DisplayName)
        .Select(item => new { item.Id, item.DisplayName })
        .ToArrayAsync();
    var knownSupplierPartners = await db.DmsIncomingInvoices
        .AsNoTracking()
        .Where(item => item.PartnerId != null)
        .OrderByDescending(item => item.UpdatedAt)
        .Select(item => new { item.SupplierOib, item.PartnerId })
        .ToArrayAsync();

    return Results.Ok(new
    {
        partners,
        approvers,
        knownSupplierPartners = knownSupplierPartners
            .GroupBy(item => item.SupplierOib, StringComparer.Ordinal)
            .Select(group => group.First())
            .ToArray(),
    });
}).RequireAuthorization("Application:dms");

app.MapPost("/api/dms/ura/upload", async (
    HttpRequest httpRequest,
    IWebHostEnvironment environment) =>
{
    if (!httpRequest.HasFormContentType)
    {
        return Results.BadRequest(new { message = "Očekivan je multipart/form-data prijenos." });
    }

    var form = await httpRequest.ReadFormAsync();
    var file = form.Files.GetFile("file");
    var upload = await SaveUraFileAsync(file, environment);
    if (upload.Error is not null)
    {
        return Results.BadRequest(new { message = upload.Error });
    }

    return Results.Ok(new
    {
        fileName = upload.FileName,
        storagePath = upload.StoragePath,
        sizeBytes = upload.SizeBytes,
        contentType = upload.ContentType,
    });
}).RequireAuthorization("UraManage");

app.MapPost("/api/dms/ura/{id:guid}/file", async (
    Guid id,
    HttpRequest httpRequest,
    ClaimsPrincipal currentUser,
    GSVNexusDbContext db,
    IWebHostEnvironment environment) =>
{
    var invoice = await db.DmsIncomingInvoices.FindAsync(id);
    if (invoice is null)
    {
        return Results.NotFound();
    }

    if (!string.IsNullOrWhiteSpace(invoice.StoragePath))
    {
        return Results.Conflict(new { message = "Račun već ima spremljenu datoteku." });
    }

    if (!httpRequest.HasFormContentType)
    {
        return Results.BadRequest(new { message = "Očekivan je multipart/form-data prijenos." });
    }

    var form = await httpRequest.ReadFormAsync();
    var upload = await SaveUraFileAsync(form.Files.GetFile("file"), environment);
    if (upload.Error is not null)
    {
        return Results.BadRequest(new { message = upload.Error });
    }

    invoice.StoragePath = upload.StoragePath;
    invoice.Source = "Datoteka priložena";
    invoice.UpdatedAt = DateTime.UtcNow;
    db.DmsAuditEvents.Add(new DmsAuditEvent
    {
        EntityType = "DmsIncomingInvoice",
        EntityId = invoice.Id,
        Action = "FileAttached",
        Actor = GetActorName(currentUser),
        Comment = "Izvorna datoteka računa je priložena.",
        PayloadJson = System.Text.Json.JsonSerializer.Serialize(new
        {
            upload.FileName,
            upload.StoragePath,
            upload.SizeBytes,
        }),
    });

    await db.SaveChangesAsync();
    return Results.Ok(invoice);
}).RequireAuthorization("UraManage");

app.MapGet("/api/dms/ura/{id:guid}/file", async (
    Guid id,
    GSVNexusDbContext db,
    IWebHostEnvironment environment) =>
{
    var invoice = await db.DmsIncomingInvoices
        .AsNoTracking()
        .Where(item => item.Id == id)
        .Select(item => new { item.StoragePath })
        .FirstOrDefaultAsync();

    if (invoice is null)
    {
        return Results.NotFound();
    }

    if (string.IsNullOrWhiteSpace(invoice.StoragePath))
    {
        return Results.NotFound(new { message = "Za ovaj račun nije spremljena datoteka." });
    }

    var uploadRoot = Path.GetFullPath(Path.Combine(
        environment.ContentRootPath,
        "Uploads",
        "URA"));
    var filePath = Path.GetFullPath(Path.Combine(
        environment.ContentRootPath,
        invoice.StoragePath));
    var uploadRootWithSeparator = uploadRoot + Path.DirectorySeparatorChar;

    if (!filePath.StartsWith(uploadRootWithSeparator, StringComparison.OrdinalIgnoreCase))
    {
        return Results.BadRequest(new { message = "Putanja datoteke nije valjana." });
    }

    if (!System.IO.File.Exists(filePath))
    {
        return Results.NotFound(new { message = "Datoteka računa nije pronađena." });
    }

    var contentType = Path.GetExtension(filePath).ToLowerInvariant() switch
    {
        ".pdf" => "application/pdf",
        ".xml" => "application/xml",
        ".png" => "image/png",
        ".jpg" or ".jpeg" => "image/jpeg",
        ".tif" or ".tiff" => "image/tiff",
        _ => "application/octet-stream",
    };

    return Results.File(filePath, contentType, enableRangeProcessing: true);
}).RequireAuthorization("Application:dms");

app.MapPost("/api/dms/ura", async (
    DmsIncomingInvoiceRequest request,
    ClaimsPrincipal currentUser,
    GSVNexusDbContext db) =>
{
    var errors = new Dictionary<string, string[]>();
    if (string.IsNullOrWhiteSpace(request.InvoiceNumber) || request.InvoiceNumber.Trim().Length > 100)
        errors["invoiceNumber"] = ["Broj računa je obavezan i ne smije biti dulji od 100 znakova."];
    if (string.IsNullOrWhiteSpace(request.SupplierName) || request.SupplierName.Trim().Length > 300)
        errors["supplierName"] = ["Naziv dobavljača je obavezan i ne smije biti dulji od 300 znakova."];
    if (string.IsNullOrWhiteSpace(request.SupplierOib) || request.SupplierOib.Trim().Length > 11)
        errors["supplierOib"] = ["OIB dobavljača je obavezan i ne smije biti dulji od 11 znakova."];
    if (request.DocumentType?.Length > 50) errors["documentType"] = ["Vrsta dokumenta ne smije biti dulja od 50 znakova."];
    if (request.Iban?.Length > 34) errors["iban"] = ["IBAN ne smije biti dulji od 34 znaka."];
    if (request.PaymentReference?.Length > 100) errors["paymentReference"] = ["Poziv na broj ne smije biti dulji od 100 znakova."];
    if (request.ProjectCode?.Length > 100) errors["projectCode"] = ["Radni nalog ne smije biti dulji od 100 znakova."];
    if (request.CostPlaceCode?.Length > 100) errors["costPlaceCode"] = ["Vrsta troška ne smije biti dulja od 100 znakova."];
    if (request.CostEstimateLine?.Length > 100) errors["costEstimateLine"] = ["Stavka troškovnika ne smije biti dulja od 100 znakova."];
    if (request.ContractReference?.Length > 200) errors["contractReference"] = ["Ugovor ne smije biti dulji od 200 znakova."];
    if (request.PurchaseOrderReference?.Length > 200) errors["purchaseOrderReference"] = ["Narudžbenica ne smije biti dulja od 200 znakova."];
    if (request.Source?.Length > 200) errors["source"] = ["Izvor ne smije biti dulji od 200 znakova."];
    if (request.StoragePath?.Length > 500) errors["storagePath"] = ["Putanja datoteke nije valjana."];
    if (request.Note?.Length > 2000) errors["note"] = ["Napomena ne smije biti dulja od 2000 znakova."];
    if (request.InvoiceDate == default) errors["invoiceDate"] = ["Datum računa je obavezan."];
    if (request.DueDate == default) errors["dueDate"] = ["Datum dospijeća je obavezan."];
    if (request.NetAmount < 0 || request.VatAmount < 0 || request.GrossAmount < 0)
        errors["amounts"] = ["Iznosi računa ne mogu biti negativni."];

    if (errors.Count > 0) return Results.ValidationProblem(errors);

    var invoice = new DmsIncomingInvoice
    {
        DocumentType = NormalizeOptional(request.DocumentType) ?? "URA račun",
        InvoiceNumber = request.InvoiceNumber.Trim(),
        SupplierName = request.SupplierName.Trim(),
        SupplierOib = request.SupplierOib.Trim(),
        Iban = request.Iban?.Trim(),
        PaymentReference = NormalizeOptional(request.PaymentReference),
        InvoiceDate = request.InvoiceDate,
        DueDate = request.DueDate,
        NetAmount = request.NetAmount,
        VatAmount = request.VatAmount,
        GrossAmount = request.GrossAmount,
        ProjectCode = request.ProjectCode?.Trim().ToUpperInvariant(),
        CostPlaceCode = request.CostPlaceCode?.Trim().ToUpperInvariant(),
        CostEstimateLine = NormalizeOptional(request.CostEstimateLine),
        ContractReference = NormalizeOptional(request.ContractReference),
        PurchaseOrderReference = NormalizeOptional(request.PurchaseOrderReference),
        ReverseCharge = request.ReverseCharge,
        Status = "Pristiglo",
        AssignedTo = request.AssignedTo?.Trim(),
        Source = request.Source?.Trim(),
        StoragePath = request.StoragePath?.Trim(),
        Note = request.Note?.Trim(),
    };

    db.DmsIncomingInvoices.Add(invoice);
    db.DmsAuditEvents.Add(new DmsAuditEvent
    {
        EntityType = "DmsIncomingInvoice",
        EntityId = invoice.Id,
        Action = "Created",
        Actor = GetActorName(currentUser),
        Comment = "Ulazni račun je pristigao.",
        PayloadJson = $$"""{"invoiceNumber":"{{invoice.InvoiceNumber}}","status":"Pristiglo"}""",
    });

    await db.SaveChangesAsync();
    return Results.Created($"/api/dms/ura/{invoice.Id}", invoice);
}).RequireAuthorization("UraManage");

app.MapPost("/api/dms/ura/{id:guid}/transition", async (
    Guid id,
    DmsIncomingInvoiceTransitionRequest request,
    ClaimsPrincipal currentUser,
    GSVNexusDbContext db,
    IWebHostEnvironment environment) =>
{
    var invoice = await db.DmsIncomingInvoices.FindAsync(id);
    if (invoice is null)
    {
        return Results.NotFound();
    }

    var allowedTransitions = new Dictionary<string, string[]>
    {
        ["Pristiglo"] = ["Na ovjeri", "Odbačeno"],
        ["Vraćeno"] = ["Na ovjeri", "Odbačeno"],
        ["Na ovjeri"] = ["Ovjereno", "Vraćeno"],
        ["Ovjereno"] = ["Za plaćanje"],
        ["Za plaćanje"] = ["Plaćeno", "Arhivirano"],
        ["Plaćeno"] = ["Arhivirano"],
    };

    if (!allowedTransitions.TryGetValue(invoice.Status, out var allowed)
        || !allowed.Contains(request.Status, StringComparer.Ordinal))
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["status"] = [$"Prijelaz '{invoice.Status}' → '{request.Status}' nije dopušten."]
        });
    }

    var currentUserId = Guid.TryParse(
        currentUser.FindFirstValue(ClaimTypes.NameIdentifier),
        out var parsedUserId)
        ? parsedUserId
        : (Guid?)null;
    var isAdministrator = currentUser.IsInRole("Administrator");
    var canManageInvoices = isAdministrator || currentUser.HasClaim("permission", "ura.manage");
    if ((request.Status is "Na ovjeri" or "Odbačeno" or "Za plaćanje" or "Plaćeno" or "Arhivirano")
        && !canManageInvoices)
    {
        return Results.Forbid();
    }

    if ((request.Status is "Ovjereno" or "Vraćeno")
        && !isAdministrator
        && (currentUserId is null || invoice.AssignedToUserId != currentUserId))
    {
        return Results.Forbid();
    }

    Partner? partner = null;
    DmsLocalUser? approver = null;
    string? projectCode = null;
    string? costPlaceCode = null;
    DateTime? approvalDueDate = null;
    if (request.Status == "Na ovjeri")
    {
        var assignmentErrors = new Dictionary<string, string[]>();
        var documentType = NormalizeOptional(request.DocumentType) ?? "URA račun";
        projectCode = NormalizeOptional(request.ProjectCode)?.ToUpperInvariant();
        costPlaceCode = NormalizeOptional(request.CostPlaceCode)?.ToUpperInvariant();
        approvalDueDate = request.ApprovalDueDate;

        if (documentType != "URA račun")
        {
            assignmentErrors["documentType"] = ["Odaberite valjanu vrstu dokumenta."];
        }
        if (request.PaymentReference?.Length > 100)
        {
            assignmentErrors["paymentReference"] = ["Poziv na broj ne smije biti dulji od 100 znakova."];
        }
        if (projectCode is null || projectCode.Length > 100)
        {
            assignmentErrors["projectCode"] = ["Radni nalog je obavezan i ne smije biti dulji od 100 znakova."];
        }
        if (costPlaceCode is null || costPlaceCode.Length > 100)
        {
            assignmentErrors["costPlaceCode"] = ["Vrsta troška je obavezna i ne smije biti dulja od 100 znakova."];
        }
        if (request.PartnerId is null)
        {
            assignmentErrors["partnerId"] = ["Odaberite partnera iz popisa."];
        }
        if (request.AssignedToUserId is null)
        {
            assignmentErrors["assignedToUserId"] = ["Odaberite osobu za ovjeru."];
        }
        if (approvalDueDate is null)
        {
            assignmentErrors["approvalDueDate"] = ["Rok ovjere je obavezan."];
        }
        if (assignmentErrors.Count > 0) return Results.ValidationProblem(assignmentErrors);

        partner = await db.Partners.FirstOrDefaultAsync(item =>
            item.Id == request.PartnerId && item.IsActive);
        if (partner is null)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["partnerId"] = ["Odabrani partner nije aktivan ili ne postoji."]
            });
        }

        approver = await db.DmsLocalUsers
            .Include(item => item.ApplicationPermissions)
            .FirstOrDefaultAsync(item => item.Id == request.AssignedToUserId && item.IsActive);
        if (approver is null
            || !(approver.IsAdministrator
                || approver.HasUraPermission
                || approver.ApplicationPermissions.Any(item =>
                    item.ApplicationKey == DmsApplicationPermissionKeys.Dms)))
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["assignedToUserId"] = ["Odabrana osoba nema aktivan pristup DMS-u."]
            });
        }

        if (!string.IsNullOrWhiteSpace(invoice.StoragePath))
        {
            var storedFilePath = ResolveUraStoredFilePath(invoice.StoragePath, environment);
            if (storedFilePath is null || !System.IO.File.Exists(storedFilePath))
            {
                return Results.BadRequest(new { message = "Izvorna datoteka računa nije pronađena u DMS pohrani." });
            }
        }

        if (!request.ConfirmDuplicate)
        {
            var duplicate = await db.DmsIncomingInvoices
                .AsNoTracking()
                .Where(item => item.Id != invoice.Id
                    && item.InvoiceNumber == invoice.InvoiceNumber
                    && item.GrossAmount == invoice.GrossAmount
                    && (item.PartnerId == partner.Id
                        || (item.PartnerId == null && item.SupplierOib == invoice.SupplierOib)))
                .OrderByDescending(item => item.CreatedAt)
                .Select(item => new { item.InvoiceNumber, item.SupplierName, item.CreatedAt })
                .FirstOrDefaultAsync();
            if (duplicate is not null)
            {
                return Results.Conflict(new
                {
                    duplicateWarning = true,
                    message = $"Mogući duplikat: račun {duplicate.InvoiceNumber} za partnera {duplicate.SupplierName} s istim ukupnim iznosom već postoji. Želite li ipak dodijeliti ovaj račun?"
                });
            }
        }
    }

    if (request.Status == "Vraćeno" && string.IsNullOrWhiteSpace(request.Comment))
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["comment"] = ["Unesite komentar za vraćanje računa."]
        });
    }

    if (request.Status == "Plaćeno" && request.PaidAmount < 0)
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["paidAmount"] = ["Plaćeni iznos ne može biti negativan."]
        });
    }
    if ((request.Status is "Ovjereno" or "Vraćeno") && invoice.DmsCaseId is null)
    {
        return Results.Conflict(new { message = "Za ovaj račun nije pronađen aktivan zadatak ovjere." });
    }

    await using var transaction = await db.Database.BeginTransactionAsync();
    var previousStatus = invoice.Status;
    invoice.Status = request.Status;
    var actorName = GetActorName(currentUser);
    if (request.Status == "Na ovjeri")
    {
        invoice.DocumentType = NormalizeOptional(request.DocumentType) ?? "URA račun";
        invoice.PartnerId = partner!.Id;
        invoice.ProjectCode = projectCode;
        invoice.CostPlaceCode = costPlaceCode;
        invoice.AssignedToUserId = approver!.Id;
        invoice.AssignedTo = approver.DisplayName;
        invoice.AssignedBy = actorName;
        invoice.AssignedAt = DateTime.UtcNow;
        invoice.ApprovalDueDate = approvalDueDate;
        invoice.ApprovalComment = null;
        invoice.ApprovedBy = null;
        invoice.ApprovedAt = null;
        invoice.PaymentReference = NormalizeOptional(request.PaymentReference) ?? invoice.PaymentReference;
        var dmsCase = await PrepareDmsInvoiceApprovalAsync(
            db,
            invoice,
            partner,
            approver,
            projectCode!,
            approvalDueDate!.Value,
            actorName,
            environment);
        if (dmsCase is null)
        {
            return Results.BadRequest(new { message = "Izvorna datoteka računa nije pronađena u DMS pohrani." });
        }
        invoice.DmsCase = dmsCase;
        invoice.DmsCaseId = dmsCase.Id;
    }
    else if (request.Status == "Ovjereno")
    {
        invoice.ApprovedBy = actorName;
        invoice.ApprovedAt = DateTime.UtcNow;
        invoice.ApprovalComment = NormalizeOptional(request.Comment);
    }
    else if (request.Status == "Vraćeno")
    {
        invoice.ApprovalComment = request.Comment!.Trim();
        invoice.AssignedToUserId = null;
        invoice.AssignedTo = null;
    }
    else if (request.Status == "Plaćeno")
    {
        invoice.PaidAt = DateTime.UtcNow;
        invoice.PaidAmount = request.PaidAmount ?? invoice.GrossAmount;
    }

    if (invoice.DmsCaseId is Guid caseId)
    {
        var dmsCase = await db.DmsCases.FindAsync(caseId);
        if (dmsCase is not null)
        {
            dmsCase.Status = request.Status;
            dmsCase.UpdatedAt = DateTime.UtcNow;
            dmsCase.CurrentStep = request.Status switch
            {
                "Na ovjeri" => "Ovjera",
                "Ovjereno" => "Ovjereno",
                "Za plaćanje" => "Plaćanje",
                "Plaćeno" => "Plaćeno",
                "Vraćeno" => "Helpdesk",
                "Odbačeno" => "Završeno",
                "Arhivirano" => "Arhiva",
                _ => dmsCase.CurrentStep,
            };
            dmsCase.AssignedTo = request.Status is "Vraćeno" or "Ovjereno" or "Za plaćanje" or "Plaćeno" or "Odbačeno" or "Arhivirano"
                ? null
                : invoice.AssignedTo;
            dmsCase.AssignedRole = request.Status switch
            {
                "Na ovjeri" => "Ovjeravatelj",
                "Ovjereno" or "Za plaćanje" => "Financije",
                "Vraćeno" => "Helpdesk",
                _ => dmsCase.AssignedRole,
            };
            if (request.Status is "Ovjereno" or "Vraćeno")
            {
                var activeTask = await db.DmsWorkflowTasks
                    .Include(item => item.WorkflowInstance)
                    .Where(item => item.WorkflowInstance.CaseId == caseId && item.Status == "Čeka")
                    .OrderByDescending(item => item.CreatedAt)
                    .FirstOrDefaultAsync();
                if (activeTask is null)
                {
                    return Results.Conflict(new { message = "Za ovaj račun nije pronađen aktivan zadatak ovjere." });
                }
                activeTask.Status = "Završeno";
                activeTask.Decision = request.Status;
                activeTask.Comment = request.Comment?.Trim();
                activeTask.CompletedAt = DateTime.UtcNow;
                activeTask.WorkflowInstance.Status = "Završeno";
            }
        }
    }

    invoice.UpdatedAt = DateTime.UtcNow;

    db.DmsAuditEvents.Add(new DmsAuditEvent
    {
        EntityType = "DmsIncomingInvoice",
        EntityId = invoice.Id,
        Action = "StatusTransition",
        Actor = actorName,
        Comment = request.Comment,
        PayloadJson = System.Text.Json.JsonSerializer.Serialize(new
        {
            from = previousStatus,
            to = request.Status,
            partnerId = request.PartnerId,
            assignedToUserId = request.AssignedToUserId,
            projectCode = request.ProjectCode,
            costPlaceCode = request.CostPlaceCode,
        }),
    });

    await db.SaveChangesAsync();
    await transaction.CommitAsync();
    return Results.Ok(new
    {
        invoice.Id,
        invoice.DocumentType,
        invoice.InvoiceNumber,
        invoice.SupplierName,
        invoice.SupplierOib,
        invoice.InvoiceDate,
        invoice.DueDate,
        invoice.NetAmount,
        invoice.VatAmount,
        invoice.GrossAmount,
        invoice.ProjectCode,
        invoice.CostPlaceCode,
        invoice.PartnerId,
        invoice.AssignedTo,
        invoice.AssignedToUserId,
        invoice.ApprovalDueDate,
        invoice.Status,
        invoice.Source,
        invoice.StoragePath,
        invoice.CreatedAt,
        invoice.PaidAt,
        invoice.PaidAmount,
    });
}).RequireAuthorization("Application:dms");

app.MapPost("/api/dms/cases", async (
    DmsCreateCaseRequest request,
    ClaimsPrincipal currentUser,
    GSVNexusDbContext db) =>
{
    if (string.IsNullOrWhiteSpace(request.Title)
        || string.IsNullOrWhiteSpace(request.DocumentTypeCode))
    {
        return Results.ValidationProblem(new Dictionary<string, string[]>
        {
            ["title"] = string.IsNullOrWhiteSpace(request.Title)
                ? ["Naziv predmeta je obvezan."]
                : [],
            ["documentTypeCode"] = string.IsNullOrWhiteSpace(request.DocumentTypeCode)
                ? ["Vrsta dokumenta je obvezna."]
                : [],
        });
    }

    var caseNumber = await GenerateCaseNumberAsync(db, request.ProjectCode, request.DocumentTypeCode);
    var caseItem = new DmsCase
    {
        CaseNumber = caseNumber,
        Title = request.Title.Trim(),
        DocumentTypeCode = request.DocumentTypeCode.Trim().ToUpperInvariant(),
        ProjectCode = request.ProjectCode?.Trim().ToUpperInvariant(),
        Status = "Zaprimljeno",
        CurrentStep = "Zaprimanje",
        AssignedRole = request.AssignedRole?.Trim(),
        AssignedTo = request.AssignedTo?.Trim(),
        DueAt = request.DueAt,
    };

    db.DmsCases.Add(caseItem);
    db.DmsAuditEvents.Add(new DmsAuditEvent
    {
        EntityType = "DmsCase",
        EntityId = caseItem.Id,
        Action = "Created",
        Actor = GetActorName(currentUser),
        Comment = "Predmet je stvoren iz ulaznog DMS redoslijeda.",
        PayloadJson = $$"""{"caseNumber":"{{caseNumber}}","status":"Zaprimljeno"}""",
    });

    await db.SaveChangesAsync();
    return Results.Created($"/api/dms/cases/{caseItem.Id}", caseItem);
}).RequireAuthorization("UraManage");

app.MapPost("/api/dms/cases/{id:guid}/transition", async (
    Guid id,
    DmsTransitionRequest request,
    ClaimsPrincipal currentUser,
    GSVNexusDbContext db) =>
{
    var caseItem = await db.DmsCases.FindAsync(id);
    if (caseItem is null)
    {
        return Results.NotFound();
    }

    var allowedTransitions = new Dictionary<string, string[]>
    {
        ["Zaprimljeno"] = ["Evidentirano"],
        ["Evidentirano"] = ["Dodijeljeno"],
        ["Dodijeljeno"] = ["U obradi", "Vraćeno"],
        ["U obradi"] = ["Na odobravanju", "Vraćeno"],
        ["Na odobravanju"] = ["Odobreno", "Odobreno s primjedbama", "Odbijeno", "Vraćeno"],
        ["Odobreno"] = ["Distribuirano"],
        ["Odobreno s primjedbama"] = ["Distribuirano", "Vraćeno"],
        ["Vraćeno"] = ["U obradi", "Evidentirano"],
        ["Odbijeno"] = ["Arhivirano"],
        ["Distribuirano"] = ["Arhivirano"],
    };

    if (!allowedTransitions.TryGetValue(caseItem.Status, out var allowed)
        || !allowed.Contains(request.Status, StringComparer.Ordinal))
    {
        return Results.ValidationProblem(
            new Dictionary<string, string[]>
            {
                ["status"] = [$"Prijelaz '{caseItem.Status}' → '{request.Status}' nije dopušten."]
            });
    }

    var previousStatus = caseItem.Status;
    caseItem.Status = request.Status;
    caseItem.CurrentStep = request.CurrentStep ?? request.Status;
    caseItem.AssignedTo = request.AssignedTo ?? caseItem.AssignedTo;
    caseItem.UpdatedAt = DateTime.UtcNow;

    db.DmsAuditEvents.Add(new DmsAuditEvent
    {
        EntityType = "DmsCase",
        EntityId = caseItem.Id,
        Action = "StatusTransition",
        Actor = GetActorName(currentUser),
        Comment = request.Comment,
        PayloadJson = $$"""{"from":"{{previousStatus}}","to":"{{request.Status}}"}""",
    });

    await db.SaveChangesAsync();
    return Results.Ok(caseItem);
}).RequireAuthorization("UraManage");

app.Run();

static async Task<DmsCase?> PrepareDmsInvoiceApprovalAsync(
    GSVNexusDbContext db,
    DmsIncomingInvoice invoice,
    Partner partner,
    DmsLocalUser approver,
    string projectCode,
    DateTime approvalDueDate,
    string actor,
    IWebHostEnvironment environment)
{
    string? storedFilePath = null;
    FileInfo? fileInfo = null;
    if (!string.IsNullOrWhiteSpace(invoice.StoragePath))
    {
        storedFilePath = ResolveUraStoredFilePath(invoice.StoragePath, environment);
        if (storedFilePath is null) return null;
        fileInfo = new FileInfo(storedFilePath);
        if (!fileInfo.Exists) return null;
    }

    var workOrderFolder = await db.DmsCategories
        .FirstOrDefaultAsync(item => item.ParentId == null && item.Name == projectCode);
    if (workOrderFolder is null)
    {
        workOrderFolder = new DmsCategory
        {
            Id = Guid.NewGuid(),
            Name = projectCode,
        };
        db.DmsCategories.Add(workOrderFolder);
    }

    var invoiceFolder = await db.DmsCategories
        .FirstOrDefaultAsync(item => item.ParentId == workOrderFolder.Id && item.Name == "04 URA");
    if (invoiceFolder is null)
    {
        invoiceFolder = new DmsCategory
        {
            Id = Guid.NewGuid(),
            Name = "04 URA",
            ParentId = workOrderFolder.Id,
            Parent = workOrderFolder,
        };
        db.DmsCategories.Add(invoiceFolder);
    }

    invoice.DmsCategory = invoiceFolder;
    invoice.DmsCategoryId = invoiceFolder.Id;

    DmsDocument? document = null;
    if (storedFilePath is not null && fileInfo is not null)
    {
        if (invoice.DmsDocumentId is Guid existingDocumentId)
        {
            document = await db.DmsDocuments.FindAsync(existingDocumentId);
            if (document is not null)
            {
                document.CategoryId = invoiceFolder.Id;
                document.Category = invoiceFolder;
            }
        }

        if (document is null)
        {
            var sourceStoragePath = invoice.StoragePath!;
            var documentName = $"Račun {invoice.InvoiceNumber} - {partner.Name}";
            if (documentName.Length > 300) documentName = documentName[..300];
            var mimeType = GetUraMimeType(storedFilePath);
            document = new DmsDocument
            {
                Id = Guid.NewGuid(),
                Name = documentName,
                StoragePath = sourceStoragePath,
                MimeType = mimeType,
                PartnerOrProject = projectCode,
                Status = "Na ovjeri",
                CategoryId = invoiceFolder.Id,
                Category = invoiceFolder,
                SizeBytes = fileInfo.Length,
                Versions =
                [
                    new DmsDocumentVersion
                    {
                        Id = Guid.NewGuid(),
                        StoragePath = sourceStoragePath,
                        VersionNumber = 1,
                        SizeBytes = fileInfo.Length,
                        MimeType = mimeType,
                        CreatedBy = actor,
                    }
                ],
            };
            invoice.DmsDocument = document;
            invoice.DmsDocumentId = document.Id;
            db.DmsDocuments.Add(document);
        }
    }

    DmsCase? dmsCase = null;
    if (invoice.DmsCaseId is Guid existingCaseId)
    {
        dmsCase = await db.DmsCases.FindAsync(existingCaseId);
    }

    var caseTitle = $"Račun {invoice.InvoiceNumber} - {partner.Name}";
    if (caseTitle.Length > 300) caseTitle = caseTitle[..300];

    if (dmsCase is null)
    {
        dmsCase = new DmsCase
        {
            Id = Guid.NewGuid(),
            CaseNumber = await GenerateCaseNumberAsync(db, projectCode, "URA"),
            Title = caseTitle,
            DocumentTypeCode = "URA",
            ProjectCode = projectCode,
            DocumentId = document?.Id,
            Document = document,
            Status = "Na ovjeri",
            CurrentStep = "Ovjera",
            AssignedRole = "Ovjeravatelj",
            AssignedTo = approver.DisplayName,
            DueAt = approvalDueDate,
        };
        db.DmsCases.Add(dmsCase);
        invoice.DmsCaseId = dmsCase.Id;
    }
    else
    {
        dmsCase.Title = caseTitle;
        dmsCase.ProjectCode = projectCode;
        if (document is not null)
        {
            dmsCase.DocumentId = document.Id;
            dmsCase.Document = document;
        }
        dmsCase.Status = "Na ovjeri";
        dmsCase.CurrentStep = "Ovjera";
        dmsCase.AssignedRole = "Ovjeravatelj";
        dmsCase.AssignedTo = approver.DisplayName;
        dmsCase.DueAt = approvalDueDate;
        dmsCase.UpdatedAt = DateTime.UtcNow;
    }

    var template = await db.DmsWorkflowTemplates
        .FirstOrDefaultAsync(item => item.Code == "URA-APPROVAL");
    if (template is null)
    {
        template = new DmsWorkflowTemplate
        {
            Id = Guid.NewGuid(),
            Code = "URA-APPROVAL",
            Name = "Ovjera ulaznog računa",
            DocumentTypeCode = "URA",
            StepsJson = """[{"key":"ovjera","name":"Ovjera"}]""",
            RuleDescription = "Dodjela ulaznog računa imenovanom ovjeravatelju.",
        };
        db.DmsWorkflowTemplates.Add(template);
    }

    var instance = new DmsWorkflowInstance
    {
        Id = Guid.NewGuid(),
        Case = dmsCase,
        CaseId = dmsCase.Id,
        Template = template,
        TemplateId = template.Id,
        Status = "Aktivan",
        CurrentStep = "Ovjera",
    };
    var task = new DmsWorkflowTask
    {
        Id = Guid.NewGuid(),
        WorkflowInstance = instance,
        WorkflowInstanceId = instance.Id,
        StepKey = "ovjera",
        AssigneeRole = "Ovjeravatelj",
        AssigneePerson = approver.DisplayName,
        Status = "Čeka",
        DueAt = approvalDueDate,
    };
    db.DmsWorkflowInstances.Add(instance);
    db.DmsWorkflowTasks.Add(task);
    return dmsCase;
}

static string? ResolveUraStoredFilePath(string storagePath, IWebHostEnvironment environment)
{
    if (string.IsNullOrWhiteSpace(storagePath)) return null;

    var uploadRoot = Path.GetFullPath(Path.Combine(
        environment.ContentRootPath,
        "Uploads",
        "URA"));
    var filePath = Path.GetFullPath(Path.Combine(
        environment.ContentRootPath,
        storagePath));
    var uploadRootWithSeparator = uploadRoot + Path.DirectorySeparatorChar;
    return filePath.StartsWith(uploadRootWithSeparator, StringComparison.OrdinalIgnoreCase)
        ? filePath
        : null;
}

static string GetUraMimeType(string filePath) =>
    Path.GetExtension(filePath).ToLowerInvariant() switch
    {
        ".pdf" => "application/pdf",
        ".xml" => "application/xml",
        ".png" => "image/png",
        ".jpg" or ".jpeg" => "image/jpeg",
        ".tif" or ".tiff" => "image/tiff",
        _ => "application/octet-stream",
    };

static async Task<UraFileUploadResult> SaveUraFileAsync(
    IFormFile? file,
    IWebHostEnvironment environment)
{
    if (file is null || file.Length == 0)
    {
        return new UraFileUploadResult(null, null, 0, null, "Odaberite datoteku računa.");
    }

    var allowedExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".xml", ".png", ".jpg", ".jpeg", ".tif", ".tiff"
    };
    var extension = Path.GetExtension(file.FileName);
    if (!allowedExtensions.Contains(extension))
    {
        return new UraFileUploadResult(
            null,
            null,
            0,
            null,
            "Podržani formati: PDF, XML, PNG, JPG i TIFF.");
    }

    if (file.Length > 20 * 1024 * 1024)
    {
        return new UraFileUploadResult(null, null, 0, null, "Datoteka ne smije biti veća od 20 MB.");
    }

    var storedFileName = $"{Guid.NewGuid():N}{extension.ToLowerInvariant()}";
    var relativeDirectory = Path.Combine("Uploads", "URA", DateTime.UtcNow.ToString("yyyy"));
    var fullDirectory = Path.Combine(environment.ContentRootPath, relativeDirectory);
    Directory.CreateDirectory(fullDirectory);

    var fullPath = Path.Combine(fullDirectory, storedFileName);
    await using var stream = File.Create(fullPath);
    await file.CopyToAsync(stream);

    return new UraFileUploadResult(
        Path.Combine(relativeDirectory, storedFileName),
        file.FileName,
        file.Length,
        file.ContentType,
        null);
}

static async Task<string> GenerateCaseNumberAsync(
    GSVNexusDbContext db,
    string? projectCode,
    string documentTypeCode)
{
    var prefix = string.IsNullOrWhiteSpace(projectCode)
        ? "DMS"
        : projectCode.Trim().ToUpperInvariant();
    var typeCode = documentTypeCode.Trim().ToUpperInvariant();
    var year = DateTime.UtcNow.Year;
    var count = await db.DmsCases.CountAsync(
        item => item.ProjectCode == prefix
            && item.DocumentTypeCode == typeCode
            && item.CreatedAt.Year == year) + 1;

    return $"{prefix}-{typeCode}-{count:0000}";
}

static ClaimsPrincipal CreateUserPrincipal(DmsLocalUser user)
{
    var claims = new List<Claim>
    {
        new(ClaimTypes.NameIdentifier, user.Id.ToString()),
        new(ClaimTypes.Name, user.UserName),
        new("display_name", user.DisplayName),
    };

    if (user.IsAdministrator)
    {
        claims.Add(new Claim(ClaimTypes.Role, "Administrator"));
    }

    if (user.HasUraPermission)
    {
        claims.Add(new Claim("permission", "ura.manage"));
    }

    var applicationPermissions = user.IsAdministrator
        ? DmsApplicationPermissionKeys.All
        : user.ApplicationPermissions
            .Select(item => item.ApplicationKey)
            .Append(user.HasUraPermission ? DmsApplicationPermissionKeys.Dms : string.Empty)
            .Where(item => !string.IsNullOrEmpty(item))
            .Distinct(StringComparer.Ordinal);
    claims.AddRange(applicationPermissions.Select(
        applicationKey => new Claim("application", applicationKey)));

    return new ClaimsPrincipal(
        new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
}

static bool TryNormalizeApplicationPermissionKeys(
    string[]? requestedPermissions,
    out string[] normalizedPermissions)
{
    normalizedPermissions = (requestedPermissions ?? [])
        .Select(item => item.Trim())
        .Distinct(StringComparer.Ordinal)
        .ToArray();

    return normalizedPermissions.All(DmsApplicationPermissionKeys.Contains);
}

static DmsLocalUserResponse ToLocalUserResponse(DmsLocalUser user) =>
    new(
        user.Id,
        user.UserName,
        user.DisplayName,
        user.HasUraPermission || user.IsAdministrator,
        user.IsAdministrator,
        user.IsActive,
        user.IsAdministrator
            ? DmsApplicationPermissionKeys.All
            : user.ApplicationPermissions
                .Select(item => item.ApplicationKey)
                .Append(user.HasUraPermission ? DmsApplicationPermissionKeys.Dms : string.Empty)
                .Where(item => !string.IsNullOrEmpty(item))
                .Distinct(StringComparer.Ordinal)
                .OrderBy(item => item, StringComparer.Ordinal)
                .ToArray());

static string GetActorName(ClaimsPrincipal user) =>
    user.FindFirstValue("display_name")
    ?? user.Identity?.Name
    ?? user.FindFirstValue(ClaimTypes.NameIdentifier)
    ?? "Unknown user";

static string? NormalizeOptional(string? value) =>
    string.IsNullOrWhiteSpace(value) ? null : value.Trim();

static (Partner? Partner, Dictionary<string, string[]> Errors) NormalizeAndValidatePartner(
    CreatePartnerRequest request)
{
    var name = request.Name?.Trim();
    var partnerType = request.PartnerType?.Trim();
    var taxNumber = string.IsNullOrWhiteSpace(request.TaxNumber)
        ? null
        : request.TaxNumber.Trim().ToUpperInvariant();
    var address = NormalizeOptional(request.Address);
    var postalCode = NormalizeOptional(request.PostalCode);
    var city = NormalizeOptional(request.City);
    var country = string.IsNullOrWhiteSpace(request.Country)
        ? "Hrvatska"
        : request.Country.Trim();
    var email = NormalizeOptional(request.Email);
    var phone = NormalizeOptional(request.Phone);
    var iban = string.IsNullOrWhiteSpace(request.Iban)
        ? null
        : request.Iban.Replace(" ", string.Empty).Trim().ToUpperInvariant();
    var notes = NormalizeOptional(request.Notes);

    var errors = new Dictionary<string, string[]>();
    var allowedPartnerTypes = new[] { "Kupac", "Dobavljač", "Kupac i dobavljač" };
    if (string.IsNullOrWhiteSpace(name) || name.Length > 200)
    {
        errors["name"] = ["Naziv partnera je obavezan i ne smije biti dulji od 200 znakova."];
    }

    if (partnerType is null || !allowedPartnerTypes.Contains(partnerType, StringComparer.Ordinal))
    {
        errors["partnerType"] = ["Odaberite valjanu vrstu partnera."];
    }

    if (taxNumber?.Length > 32) errors["taxNumber"] = ["OIB / PDV ID ne smije biti dulji od 32 znaka."];
    if (address?.Length > 200) errors["address"] = ["Adresa ne smije biti dulja od 200 znakova."];
    if (postalCode?.Length > 20) errors["postalCode"] = ["Poštanski broj ne smije biti dulji od 20 znakova."];
    if (city?.Length > 100) errors["city"] = ["Grad ne smije biti dulji od 100 znakova."];
    if (country.Length > 100) errors["country"] = ["Država ne smije biti dulja od 100 znakova."];
    if (email?.Length > 254) errors["email"] = ["E-pošta ne smije biti dulja od 254 znaka."];
    else if (email is not null && !new EmailAddressAttribute().IsValid(email))
    {
        errors["email"] = ["Unesite valjanu adresu e-pošte."];
    }
    if (phone?.Length > 50) errors["phone"] = ["Telefon ne smije biti dulji od 50 znakova."];
    if (iban?.Length > 34) errors["iban"] = ["IBAN ne smije biti dulji od 34 znaka."];
    if (notes?.Length > 2000) errors["notes"] = ["Napomena ne smije biti dulja od 2000 znakova."];

    if (errors.Count > 0) return (null, errors);

    return (new Partner
    {
        Name = name!,
        PartnerType = partnerType!,
        TaxNumber = taxNumber,
        Address = address,
        PostalCode = postalCode,
        City = city,
        Country = country,
        Email = email,
        Phone = phone,
        Iban = iban,
        Notes = notes,
    }, errors);
}

public sealed record UraFileUploadResult(
    string? StoragePath,
    string? FileName,
    long SizeBytes,
    string? ContentType,
    string? Error);

public sealed record DmsLocalLoginRequest(string UserName, string Password);

public sealed record CreatePartnerRequest(
    string? Name,
    string? PartnerType,
    string? TaxNumber = null,
    string? Address = null,
    string? PostalCode = null,
    string? City = null,
    string? Country = null,
    string? Email = null,
    string? Phone = null,
    string? Iban = null,
    string? Notes = null);

public sealed record DmsCreateLocalUserRequest(
    string UserName,
    string DisplayName,
    string Password,
    bool HasUraPermission,
    bool IsAdministrator = false,
    string[]? ApplicationPermissions = null);

public sealed record DmsUpdateLocalUserRequest(
    bool HasUraPermission,
    bool IsActive,
    bool IsAdministrator = false,
    string[]? ApplicationPermissions = null);

public sealed record DmsLocalUserResponse(
    Guid Id,
    string UserName,
    string DisplayName,
    bool HasUraPermission,
    bool IsAdministrator,
    bool IsActive,
    string[] ApplicationPermissions);

public sealed record DmsTransitionRequest(
    string Status,
    string Actor,
    string? CurrentStep = null,
    string? AssignedTo = null,
    string? Comment = null);

public sealed record DmsCreateCaseRequest(
    string Title,
    string DocumentTypeCode,
    string? ProjectCode = null,
    string? AssignedRole = null,
    string? AssignedTo = null,
    DateTime? DueAt = null,
    string? Actor = null);

public sealed record DmsIncomingInvoiceRequest(
    string InvoiceNumber,
    string SupplierName,
    string SupplierOib,
    DateTime InvoiceDate,
    DateTime DueDate,
    decimal NetAmount,
    decimal VatAmount,
    decimal GrossAmount,
    string? DocumentType = null,
    string? Iban = null,
    string? PaymentReference = null,
    string? ProjectCode = null,
    string? CostPlaceCode = null,
    string? AssignedTo = null,
    string? Source = null,
    string? StoragePath = null,
    string? Note = null,
    string? CostEstimateLine = null,
    string? ContractReference = null,
    string? PurchaseOrderReference = null,
    bool ReverseCharge = false,
    string? Actor = null);

public sealed record DmsIncomingInvoiceTransitionRequest(
    string Status,
    string? Actor = null,
    string? AssignedTo = null,
    string? ProjectCode = null,
    string? CostPlaceCode = null,
    string? Comment = null,
    Guid? PartnerId = null,
    Guid? AssignedToUserId = null,
    DateTime? ApprovalDueDate = null,
    string? DocumentType = null,
    string? PaymentReference = null,
    bool ConfirmDuplicate = false,
    decimal? PaidAmount = null);
