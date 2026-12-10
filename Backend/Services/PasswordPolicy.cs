namespace ProjectAdvertex.Services;

public static class PasswordPolicy
{
    public const int MinLength = 8;
    public const int MaxLength = 72;

    // Password theek hai to null deta hai, nahi to error message deta hai
    public static string? Validate(string? password, string? loginId = null)
    {
        if (string.IsNullOrEmpty(password))
            return "Password is required";

        if (password.Length < MinLength)
            return $"Password must be at least {MinLength} characters";

        if (password.Length > MaxLength)
            return $"Password can be maximum {MaxLength} characters";

        if (!password.Any(char.IsUpper))
            return "Password must contain at least one capital letter";

        if (!password.Any(char.IsLower))
            return "Password must contain at least one small letter";

        if (!password.Any(char.IsDigit))
            return "Password must contain at least one number";

        if (!password.Any(c => !char.IsLetterOrDigit(c) && !char.IsWhiteSpace(c)))
            return "Password must contain at least one special character (like @ # $ !)";

        if (password.Any(char.IsWhiteSpace))
            return "Password cannot contain spaces";

        if (!string.IsNullOrWhiteSpace(loginId) &&
            password.Contains(loginId, StringComparison.OrdinalIgnoreCase))
            return "Password cannot contain your login id";

        if (CommonPasswords.Contains(password.ToLowerInvariant()))
            return "This password is too common, choose a different one";

        return null;
    }

    private static readonly HashSet<string> CommonPasswords = new()
    {
        "password@123", "password#123", "password1!", "admin@123", "admin@1234",
        "welcome@123", "qwerty@123", "abcd@1234", "india@123", "india@1234",
        "pass@1234", "test@1234", "user@1234", "p@ssw0rd", "p@ssword1"
    };
}