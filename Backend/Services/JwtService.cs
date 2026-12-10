using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using ProjectAdvertex.DTOs.Auth;
using ProjectAdvertex.Settings;

namespace ProjectAdvertex.Services;

// Token ke andar jo naam use honge, wo ek hi jagah likhe hain
public static class AuthClaims
{
    public const string UserId = "uid";
    public const string TokenVersion = "tv";
    public const string LoginId = "login";
    public const string FullName = "name";
    
}

public interface IJwtService
{
    (string Token, DateTime ExpiresAt) CreateToken(AuthUser user);
}

public class JwtService : IJwtService
{
    private readonly JwtSettings _settings;

    public JwtService(IOptions<JwtSettings> options)
    {
        _settings = options.Value;

        if (string.IsNullOrWhiteSpace(_settings.Key) || _settings.Key.Length < 32)
            throw new InvalidOperationException(
                "Jwt:Key is missing or too short. Add it in User Secrets (at least 32 characters).");
    }

    public (string Token, DateTime ExpiresAt) CreateToken(AuthUser user)
    {
        var expires = DateTime.UtcNow.AddMinutes(_settings.ExpiryMinutes);

        // Token me sirf zaruri cheezein. Password, hash ya permissions nahi
        var claims = new List<Claim>
        {
            new(AuthClaims.UserId, user.UserId.ToString()),
            new(AuthClaims.TokenVersion, user.TokenVersion.ToString()),
            new(AuthClaims.LoginId, user.LoginId),
            new(AuthClaims.FullName, user.FullName),
          
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.Key));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _settings.Issuer,
            audience: _settings.Audience,
            claims: claims,
            notBefore: DateTime.UtcNow,
            expires: expires,
            signingCredentials: creds);

        return (new JwtSecurityTokenHandler().WriteToken(token), expires);
    }
}