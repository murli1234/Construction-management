using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs;
using ProjectAdvertex.DTOs.Auth;
using ProjectAdvertex.Repositories;
using ProjectAdvertex.Services;
using ProjectAdvertex.Settings;
namespace ProjectAdvertex.Controllers;


[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly IAuthRepository _repo;
    private readonly IPasswordService _passwords;
    private readonly IJwtService _jwt;
    private readonly IResetTokenService _resetTokens;
    private readonly IEmailService _email;
    private readonly AppSettings _app;
    private readonly IAuditLogWriter _auditLogWriter;

    public AuthController(
        IAuthRepository repo,
        IPasswordService passwords,
        IJwtService jwt,
        IResetTokenService resetTokens,
        IEmailService email,
        IOptions<AppSettings> app,
        IAuditLogWriter auditLogWriter)
    {
        _repo = repo;
        _passwords = passwords;
        _jwt = jwt;
        _resetTokens = resetTokens;
        _email = email;
        _app = app.Value;
        _auditLogWriter = auditLogWriter;
    }
    // POST: api/auth/set-user-permission
    [Authorize]
    [HttpPost("set-user-permission")]
    public async Task<IActionResult> SetUserPermission(
        [FromBody] UserPermissionSetDto dto)
    {
        var actorId = GetUserId();

        if (actorId == null)
            return Unauthorized();

        var permissions = await _repo.GetPermissionsAsync(actorId.Value);

        if (!permissions.Contains("user.update", StringComparer.OrdinalIgnoreCase))
            return StatusCode(403, new
            {
                message = "You do not have permission to update user permissions."
            });

        if (dto.UserId <= 0 || dto.PermissionId <= 0)
            return BadRequest(new { message = "Invalid user or permission ID." });

        // old state fetch karo
        var allPerms = await _repo.GetUserPermissionsAllAsync(dto.UserId);
        var oldPerm = allPerms.FirstOrDefault(p => p.PermissionId == dto.PermissionId);

        var result = await _repo.SetUserPermissionAsync(
            dto.UserId,
            dto.PermissionId,
            dto.IsAllowed
        );

        if (result == 1)
        {
            var action = dto.IsAllowed == null
                ? "PERMISSION_RESET"
                : dto.IsAllowed == true ? "PERMISSION_GRANTED" : "PERMISSION_DENIED";

            var oldState = oldPerm == null ? "not_set"
                : oldPerm.UserOverride == null ? "not_set"
                : oldPerm.UserOverride == true ? "allowed" : "denied";

            var newState = dto.IsAllowed == null ? "not_set"
                : dto.IsAllowed == true ? "allowed" : "denied";

            await _auditLogWriter.LogAsync(
                action: action,
                module: "user_permission",
                recordId: dto.UserId,
                recordName: $"User#{dto.UserId}",
                oldValues: new { PermissionId = dto.PermissionId, PermissionKey = oldPerm?.PermissionKey, State = oldState },
                newValues: new { PermissionId = dto.PermissionId, PermissionKey = oldPerm?.PermissionKey, State = newState }
            );
        }

        return result switch
        {
            1 => Ok(new { message = "User permission updated successfully." }),
            0 => NotFound(new { message = "User not found or inactive." }),
            -1 => BadRequest(new { message = "Super Admin permissions cannot be modified." }),
            -2 => BadRequest(new { message = "Invalid permission ID." }),
            _ => StatusCode(500, new { message = "Unable to update user permission." })
        };
    }

    // GET: api/auth/me   (token chahiye)
    // React page refresh par isse user aur uski taaza permissions mangta hai
    [Authorize]
    [HttpGet("me")]
    public async Task<IActionResult> Me()
    {
        var userId = GetUserId();
        if (userId == null)
            return Unauthorized();

        var user = await _repo.GetByIdAsync(userId.Value);
        if (user == null || !user.IsActive)
            return Unauthorized();

        var permissions = await _repo.GetPermissionsAsync(user.UserId);

        return Ok(new
        {
            userId = user.UserId,
            loginId = user.LoginId,
            fullName = user.FullName,
            email = user.Email,
            mustChangePassword = user.MustChangePassword,
            permissions
        });
    }

    // POST: api/auth/logout   (token chahiye)
    [Authorize]
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        var userId = GetUserId();
        var loginId = User.FindFirst(AuthClaims.LoginId)?.Value;

        await _repo.AddLogAsync("LOGOUT", userId, loginId, "auth",
            ip: GetIp(), userAgent: GetUserAgent());

        return Ok(new { message = "Logged out" });
    }

    // GET: api/auth/register-status
    [HttpGet("register-status")]
    public async Task<IActionResult> RegisterStatus()
    {
        var count = await _repo.GetUserCountAsync();
        return Ok(new { registrationOpen = count == 0 });
    }

    // POST: api/auth/create-user
    // Sirf user.create permission wala logged-in user account bana sakta hai
    [Authorize]
    [HttpPost("create-user")]
    public async Task<IActionResult> CreateUser(UserCreateDto dto)
    {
        var actorId = GetUserId();

        if (actorId == null)
            return Unauthorized();

        // Check current user's permission
        var permissions = await _repo.GetPermissionsAsync(actorId.Value);

        if (!permissions.Contains("user.create", StringComparer.OrdinalIgnoreCase))
            return StatusCode(403, new { message = "You do not have permission to create users." });

        var loginId = (dto.LoginId ?? "").Trim();
        var email = string.IsNullOrWhiteSpace(dto.Email)
            ? null
            : dto.Email.Trim();

        if (dto.EmployeeId <= 0)
            return BadRequest(new { message = "Valid employee is required." });

        if (loginId.Length < 3 ||
            !System.Text.RegularExpressions.Regex.IsMatch(
                loginId, @"^[A-Za-z0-9._-]{3,50}$"))
            return BadRequest(new { message = "Invalid login ID." });

        if (email != null && !IsValidEmail(email))
            return BadRequest(new { message = "Enter a valid email address." });

        var passwordError = PasswordPolicy.Validate(dto.Password, loginId);

        if (passwordError != null)
            return BadRequest(new { message = passwordError });

       

        var passwordHash = _passwords.Hash(dto.Password);

        var result = await _repo.CreateUserAsync(
            loginId,
            email,
            passwordHash,
            dto.EmployeeId,
            dto.MustChangePassword,
            actorId.Value,
            GetIp(),
            GetUserAgent()
        );

        if (result > 0)
            await _auditLogWriter.LogAsync(
                action: "CREATE",
                module: "user",
                recordId: result,
                recordName: loginId,
                newValues: new { LoginId = loginId, Email = email, EmployeeId = dto.EmployeeId }
            );

        return result switch
        {
            -1 => Conflict(new { message = "Login ID already exists." }),
            -2 => Conflict(new { message = "Email already exists." }),
            -3 => StatusCode(500, new { message = "Invalid registration configuration." }),
            -4 => BadRequest(new { message = "Selected employee does not exist." }),
            -5 => BadRequest(new { message = "Employee name is missing." }),
            -6 => Conflict(new { message = "This employee already has a user account." }),
            _ when result > 0 => Ok(new
            {
                message = "User account created successfully.",
                userId = result
            }),
            _ => StatusCode(500, new { message = "Unable to create user." })
        };
    }

    // POST: api/auth/register  (sirf pehla admin)
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterDto dto)
    {
        var loginId = (dto.LoginId ?? "").Trim();
        var email = (dto.Email ?? "").Trim();
        var fullName = (dto.FullName ?? "").Trim();

        if (loginId.Length < 3)
            return BadRequest(new { message = "Login id must be at least 3 characters" });

        if (!System.Text.RegularExpressions.Regex.IsMatch(loginId, @"^[A-Za-z0-9._-]{3,50}$"))
            return BadRequest(new { message = "Login id can have only letters, numbers, dot, dash and underscore" });

        if (!IsValidEmail(email))
            return BadRequest(new { message = "Enter a valid email address" });

        if (fullName.Length == 0)
            return BadRequest(new { message = "Full name is required" });

        var passwordError = PasswordPolicy.Validate(dto.Password, loginId);
        if (passwordError != null)
            return BadRequest(new { message = passwordError });

        if (dto.Password != dto.ConfirmPassword)
            return BadRequest(new { message = "Password and confirm password do not match" });

        var hash = _passwords.Hash(dto.Password!);

        var result = await _repo.RegisterFirstAsync(
            loginId, email, fullName, hash, GetIp(), GetUserAgent());

        return result switch
        {
            -5 => StatusCode(403, new { message = "Registration is closed. Ask an admin to create your account." }),
            -3 => StatusCode(500, new { message = "Invalid registration configuration." }),
            _ => Ok(new { message = "Admin registered successfully. Please login.", userId = result })
        };
    }

    // POST: api/auth/login
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginDto dto)
    {
        var loginId = (dto.LoginId ?? "").Trim();
        var password = dto.Password ?? "";

        const string invalidMessage = "Invalid login id or password";

        if (loginId.Length == 0 || password.Length == 0)
            return BadRequest(new { message = "Login id and password are required" });

        var user = await _repo.GetByLoginAsync(loginId);

        // 1. Aisa user hi nahi: same time lagao, log likho, generic jawab do
        if (user == null)
        {
            _passwords.FakeVerify(password);
            await _repo.LoginFailedAsync(loginId, GetIp(), GetUserAgent());
            return Unauthorized(new { message = invalidMessage });
        }

        // 2. Account lock hai: password check hi nahi karte
        if (user.LockedUntil.HasValue && user.LockedUntil.Value > DateTime.UtcNow)
        {
            var minutes = (int)Math.Ceiling((user.LockedUntil.Value - DateTime.UtcNow).TotalMinutes);
            await _repo.LoginFailedAsync(loginId, GetIp(), GetUserAgent());
            return StatusCode(423, new { message = $"Account is locked. Try again after {minutes} minute(s)." });
        }

        // 3. Password galat
        if (!_passwords.Verify(password, user.PasswordHash))
        {
            var attempt = await _repo.LoginFailedAsync(loginId, GetIp(), GetUserAgent());

            if (attempt == -1)
                return StatusCode(423, new { message = "Too many wrong attempts. Account is locked for 15 minutes." });

            return Unauthorized(new { message = invalidMessage });
        }

        // 4. Password sahi, par account band hai (same generic message)
        if (!user.IsActive)
        {
            await _repo.AddLogAsync("LOGIN_FAILED", user.UserId, user.LoginId, "auth",
                ip: GetIp(), userAgent: GetUserAgent(), status: "failed",
                details: "Account is disabled");
            return Unauthorized(new { message = invalidMessage });
        }

        // 5. Sab theek: token do
        await _repo.LoginSuccessAsync(user.UserId, GetIp(), GetUserAgent());

        var permissions = await _repo.GetPermissionsAsync(user.UserId);
        var (token, expiresAt) = _jwt.CreateToken(user);

        return Ok(new LoginResponseDto
        {
            Token = token,
            ExpiresAt = expiresAt,
            UserId = user.UserId,
            LoginId = user.LoginId,
            FullName = user.FullName,
            
            MustChangePassword = user.MustChangePassword,
            Permissions = permissions
        });
    }

    // POST: api/auth/change-password   (token chahiye)
    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordDto dto)
    {
        var userId = GetUserId();
        if (userId == null)
            return Unauthorized();

        var user = await _repo.GetByIdAsync(userId.Value);
        if (user == null || !user.IsActive)
            return Unauthorized();

        var oldPassword = dto.OldPassword ?? "";

        if (oldPassword.Length == 0)
            return BadRequest(new { message = "Old password is required" });

        // 1. Purana password sahi hai?
        if (!_passwords.Verify(oldPassword, user.PasswordHash))
        {
            await _repo.AddLogAsync("PASSWORD_CHANGE_FAILED", user.UserId, user.LoginId, "auth",
                ip: GetIp(), userAgent: GetUserAgent(), status: "failed",
                details: "Old password was wrong");
            return BadRequest(new { message = "Old password is incorrect" });
        }

        // 2. Naya password strong hai?
        var passwordError = PasswordPolicy.Validate(dto.NewPassword, user.LoginId);
        if (passwordError != null)
            return BadRequest(new { message = passwordError });

        if (dto.NewPassword != dto.ConfirmPassword)
            return BadRequest(new { message = "New password and confirm password do not match" });

        // 3. Purane jaisa nahi hona chahiye
        if (dto.NewPassword == oldPassword)
            return BadRequest(new { message = "New password must be different from the old password" });

        // 4. Save (naya hash, token_version +1, must_change_password band)
        var newHash = _passwords.Hash(dto.NewPassword!);
        var newVersion = await _repo.ChangePasswordAsync(user.UserId, newHash, GetIp(), GetUserAgent());

        if (newVersion == 0)
            return NotFound(new { message = "User not found" });

        // 5. Purane saare token band ho gaye, isliye is user ko naya token do
        user.TokenVersion = newVersion;
        user.MustChangePassword = false;
        var (token, expiresAt) = _jwt.CreateToken(user);

        return Ok(new
        {
            message = "Password changed. All other logins were signed out.",
            token,
            expiresAt
        });
    }

    // POST: api/auth/forgot-password   (bina login ke)
    // Jawab hamesha ek jaisa: koi pata nahi laga sakta ki ye email registered hai ya nahi
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordDto dto)
    {
        const string genericMessage =
            "If this email is registered, a password reset link has been sent. The link works for 15 minutes.";

        var email = (dto.Email ?? "").Trim();

        if (!IsValidEmail(email))
            return BadRequest(new { message = "Enter a valid email address" });

        var user = await _repo.GetByEmailAsync(email);

        if (user != null && user.IsActive)
        {
            var (token, tokenHash) = _resetTokens.Create();

            var tokenId = await _repo.CreateResetTokenAsync(
                user.UserId, tokenHash, 15, GetIp(), GetUserAgent());

            // -1 = ghante me 3 se zyada request, chupchap koi email nahi bhejte
            if (tokenId > 0)
            {
                var link = $"{_app.FrontendUrl.TrimEnd('/')}/reset-password?token={token}";

                var body =
                    $"Hello {user.FullName},\n\n" +
                    "We received a request to reset your password.\n\n" +
                    $"Click this link to set a new password (valid for 15 minutes, works only once):\n{link}\n\n" +
                    "If you did not ask for this, you can ignore this email. Your password will not change.";

                await _email.SendAsync(user.Email, user.FullName, "Reset your password", body);
            }
        }

        return Ok(new { message = genericMessage });
    }

    // POST: api/auth/reset-password
    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordDto dto)
    {
        var token = dto.Token?.Trim() ?? "";
        var newPassword = dto.NewPassword ?? "";
        var confirmPassword = dto.ConfirmPassword ?? "";

        if (string.IsNullOrWhiteSpace(token))
            return BadRequest(new { message = "Reset token is required" });

        if (string.IsNullOrWhiteSpace(newPassword))
            return BadRequest(new { message = "New password is required" });

        if (newPassword != confirmPassword)
            return BadRequest(new { message = "Password and confirm password do not match" });

        // Password policy validation
        var passwordError = PasswordPolicy.Validate(newPassword, "");

        if (passwordError != null)
            return BadRequest(new { message = passwordError });

        // Token aur password hash
        var tokenHash = _resetTokens.Hash(token);
        var newHash = _passwords.Hash(newPassword);

        // Database function se password reset
        var userId = await _repo.ResetPasswordAsync(
            tokenHash,
            newHash,
            GetIp(),
            GetUserAgent());

        if (userId <= 0)
        {
            return BadRequest(new
            {
                message = "Reset link is invalid, expired or already used"
            });
        }

        return Ok(new
        {
            message = "Password reset successfully. Please login with your new password."
        });
    }


    // POST: api/auth/admin-reset-password
    [Authorize]
    [HttpPost("admin-reset-password")]
    public async Task<IActionResult> AdminResetPassword(AdminResetPasswordDto dto)
    {
        var actorId = GetUserId();

        // Only Main Admin can reset employee passwords
        if (actorId != 1)
            return StatusCode(403, new
            {
                message = "You are not authorized to reset employee passwords."
            });

        if (dto.UserId <= 0 || dto.UserId == 1)
            return BadRequest(new
            {
                message = "Invalid employee user ID."
            });

        var targetUser = await _repo.GetByIdAsync(dto.UserId);

        if (targetUser == null || !targetUser.IsActive)
            return NotFound(new
            {
                message = "Active employee user account not found."
            });

        if (string.IsNullOrWhiteSpace(dto.NewPassword))
            return BadRequest(new
            {
                message = "New password is required."
            });

        if (dto.NewPassword != dto.ConfirmPassword)
            return BadRequest(new
            {
                message = "Password and confirm password do not match."
            });

        var passwordError = PasswordPolicy.Validate(
            dto.NewPassword,
            targetUser.LoginId
        );

        if (passwordError != null)
            return BadRequest(new { message = passwordError });

        var newHash = _passwords.Hash(dto.NewPassword);

        var result = await _repo.AdminResetPasswordAsync(
            dto.UserId,
            newHash,
            GetIp(),
            GetUserAgent()
        );

        if (result == 0)
            return NotFound(new
            {
                message = "Unable to reset password. User not found or inactive."
            });

        return Ok(new
        {
            message = "Employee password reset successfully. Employee must change password on next login."
        });
    }

    // GET: api/auth/permissions
    [Authorize]
    [HttpGet("permissions")]
    public async Task<IActionResult> GetAllPermissions()
    {
        var actorId = GetUserId();

        if (actorId == null)
            return Unauthorized();

        var userPermissions = await _repo.GetPermissionsAsync(actorId.Value);

        if (!userPermissions.Contains("user.view", StringComparer.OrdinalIgnoreCase))
            return StatusCode(403, new
            {
                message = "You do not have permission to view permissions."
            });

        var permissions = await _repo.GetAllPermissionsAsync();

        return Ok(permissions);
    }
    // POST: api/auth/user-permissions
    [Authorize]
    [HttpPost("user-permissions")]
    public async Task<IActionResult> GetUserPermissionsAll(
        [FromBody] UserPermissionSetDto dto)
    {
        var actorId = GetUserId();

        if (actorId == null)
            return Unauthorized();

        var permissions = await _repo.GetPermissionsAsync(actorId.Value);

        if (!permissions.Contains("user.view", StringComparer.OrdinalIgnoreCase))
            return StatusCode(403, new
            {
                message = "You do not have permission to view user permissions."
            });

        if (dto.UserId <= 0)
            return BadRequest(new { message = "Invalid user ID." });

        var userPermissions = await _repo.GetUserPermissionsAllAsync(dto.UserId);

        return Ok(userPermissions);
    }

    // ----- helpers -----
    private string? GetIp() => HttpContext.Connection.RemoteIpAddress?.ToString();

    private string? GetUserAgent() => Request.Headers.UserAgent.ToString();

    // Token se user id nikalta hai. Client se kabhi id nahi leta
    private int? GetUserId() =>
        int.TryParse(User.FindFirst(AuthClaims.UserId)?.Value, out var id) ? id : null;

    private static bool IsValidEmail(string email)
    {
        if (string.IsNullOrWhiteSpace(email) || email.Length > 100) return false;
        try
        {
            var addr = new System.Net.Mail.MailAddress(email);
            return addr.Address == email;
        }
        catch
        {
            return false;
        }
    }
}