using System.Security.Cryptography;
using System.Text;

namespace ProjectAdvertex.Services;

public interface IResetTokenService
{
    // Naya random token banata hai.
    // Token = user ko email me bhejne ke liye, TokenHash = database me save karne ke liye
    (string Token, string TokenHash) Create();

    // Email wale link se aaye token ka hash nikalta hai (database me match karne ke liye)
    string Hash(string token);
}

public class ResetTokenService : IResetTokenService
{
    public (string Token, string TokenHash) Create()
    {
        // 32 random byte, guess karna practically namumkin
        var bytes = RandomNumberGenerator.GetBytes(32);

        // URL me bhejne layak (+, /, = hata kar)
        var token = Convert.ToBase64String(bytes)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');

        return (token, Hash(token));
    }

    public string Hash(string token)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(hash).ToLowerInvariant();
    }
}