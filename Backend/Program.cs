using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.FileProviders;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using ProjectAdvertex.Models;
using ProjectAdvertex.Repositories;
using ProjectAdvertex.Services;
using ProjectAdvertex.Settings;
using System.Data;
using System.Text;


namespace ProjectAdvertex
{
    public class Program
    {
        public static void Main(string[] args)
        {
            // Function ko CommandType.StoredProcedure se call karne ke liye (sabse pehle)
            AppContext.SetSwitch("Npgsql.EnableStoredProcedureCompatMode", true);

            var builder = WebApplication.CreateBuilder(args);

            // Dapper setting: supplier_id apne aap SupplierId se match ho jayega
            Dapper.DefaultTypeMap.MatchNamesWithUnderscores = true;

            var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
            
            // permision reg
            builder.Services.AddScoped<IUserPermissionRepository, UserPermissionRepository>();

            // ---------- Settings ----------
            builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));
            builder.Services.Configure<EmailSettings>(builder.Configuration.GetSection("Email"));
            builder.Services.Configure<AppSettings>(builder.Configuration.GetSection("App"));

            // file upload (aapka pehle ka)
            builder.Services.Configure<ProjectAdvertex.DTOs.FileUploadSettings>(
                builder.Configuration.GetSection("FileUpload"));

            var jwt = builder.Configuration.GetSection("Jwt").Get<JwtSettings>() ?? new JwtSettings();
            if (string.IsNullOrWhiteSpace(jwt.Key) || jwt.Key.Length < 32)
                throw new InvalidOperationException(
                    "Jwt:Key is missing or too short. Add it in User Secrets (at least 32 characters).");

            // ---------- Controllers, OpenAPI ----------
            builder.Services.AddControllers();
            builder.Services.AddHttpContextAccessor();
            builder.Services.AddOpenApi();

            // ---------- CORS (React ke liye) ----------
            builder.Services.AddCors(options =>
            {
                options.AddPolicy("react", policy =>
                    policy.WithOrigins("http://localhost:5173")
                          .AllowAnyHeader()
                          .AllowAnyMethod());
            });

            // ---------- Database ----------
            builder.Services.AddDbContext<AppDbContext>(options =>
                options.UseNpgsql(connectionString));

            // Dapper ke liye database connection (har request ke liye nayi)
            builder.Services.AddScoped<IDbConnection>(_ => new NpgsqlConnection(connectionString));

            // ---------- Auth services ----------
            builder.Services.AddSingleton<IPasswordService, PasswordService>();
            builder.Services.AddSingleton<IJwtService, JwtService>();
            builder.Services.AddSingleton<IResetTokenService, ResetTokenService>();
            builder.Services.AddSingleton<IEmailService, EmailService>();
            builder.Services.AddScoped<IAuthRepository, AuthRepository>();
            //--------------- logservice----------------
            builder.Services.AddScoped<IAuditLogsRepository, AuditLogsRepository>();
            builder.Services.AddScoped<IAuditLogsService, AuditLogsService>();
            builder.Services.AddScoped<IAuditLogWriter, AuditLogWriter>();

            // ---------- JWT login ----------
            builder.Services
                .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.MapInboundClaims = false;   // custom claim names unchanged rahen

                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidIssuer = jwt.Issuer,
                        ValidateAudience = true,
                        ValidAudience = jwt.Audience,
                        ValidateLifetime = true,
                        ValidateIssuerSigningKey = true,
                        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
                        ClockSkew = TimeSpan.Zero,
                        NameClaimType = AuthClaims.LoginId,
                       
                    };

                    options.Events = new JwtBearerEvents
                    {
                        // DEBUG: Authorization header aaya ya nahi
                        OnMessageReceived = ctx =>
                        {
                            var h = ctx.Request.Headers.Authorization.ToString();
                            Console.WriteLine("JWT DEBUG - header: " +
                                (string.IsNullOrEmpty(h) ? "MISSING" : h.Substring(0, Math.Min(10, h.Length)) + "..."));
                            return Task.CompletedTask;
                        },

                        // DEBUG: token me kya galti hai (expired, signature, issuer...)
                        OnAuthenticationFailed = ctx =>
                        {
                            Console.WriteLine("JWT DEBUG - failed: " + ctx.Exception.GetType().Name +
                                " - " + ctx.Exception.Message);
                            return Task.CompletedTask;
                        },

                        // Har request par: user abhi active hai aur password to nahi badla?
                        OnTokenValidated = async ctx =>
                        {
                            try
                            {
                                var uidText = ctx.Principal?.FindFirst(AuthClaims.UserId)?.Value;
                                var tvText = ctx.Principal?.FindFirst(AuthClaims.TokenVersion)?.Value;
                                Console.WriteLine($"JWT DEBUG - claims uid={uidText} tv={tvText}");

                                if (!int.TryParse(uidText, out var uid) || !int.TryParse(tvText, out var tv))
                                {
                                    Console.WriteLine("JWT DEBUG - uid/tv claim missing");
                                    ctx.Fail("Invalid token");
                                    return;
                                }

                                var repo = ctx.HttpContext.RequestServices.GetRequiredService<IAuthRepository>();
                                var ok = await repo.SessionCheckAsync(uid, tv);
                                Console.WriteLine("JWT DEBUG - session check = " + ok);

                                if (!ok)
                                    ctx.Fail("Session is no longer valid");
                            }
                            catch (Exception ex)
                            {
                                Console.WriteLine("JWT DEBUG - session check ERROR: " + ex.Message);
                                ctx.Fail("Session check error");
                            }
                        }
                    };
                });

            builder.Services.AddAuthorization();

            var httpContextRegistered = builder.Services.Any(
                x => x.ServiceType == typeof(IHttpContextAccessor));

            Console.WriteLine("HTTP CONTEXT REGISTERED: " + httpContextRegistered);
            var app = builder.Build();

          var employeeUploadsPath = Path.Combine(
    app.Environment.ContentRootPath,
    "Uploads",
    "Employees"
);

            Directory.CreateDirectory(employeeUploadsPath);

            app.UseStaticFiles();

            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = new PhysicalFileProvider(employeeUploadsPath),
                RequestPath = "/Uploads/Employees"
            });

            // Labour Bill uploads path
            var labourBillsUploadsPath = Path.Combine(
                app.Environment.ContentRootPath,
                "Uploads",
                "LabourBills"
            );

            Directory.CreateDirectory(labourBillsUploadsPath);

            // Serve Labour Bill photos
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = new PhysicalFileProvider(labourBillsUploadsPath),
                RequestPath = "/Uploads/LabourBills"
            });


            // Configure the HTTP request pipeline.
            if (app.Environment.IsDevelopment())
            {
                app.MapOpenApi();
            }

          //  app.UseHttpsRedirection();

            app.UseCors("react");

        

            app.UseStaticFiles();

            app.UseAuthentication();
            app.UseAuthorization();

            app.MapControllers();

            app.Run();
        }
    }
}