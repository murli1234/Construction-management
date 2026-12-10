using BCrypt.Net;

namespace ProjectAdvertex.Services;

public interface IPasswordService
{
    // Password ka hash banata hai (database me yahi save hoga)
    string Hash(string password);

    // Login par: diya hua password hash se match karta hai ya nahi
    bool Verify(string password, string hash);

    // Login id galat ho tab bhi same time lage, taaki time se pata na chale ki user hai ya nahi
    void FakeVerify(string password);
}

public class PasswordService : IPasswordService
{
    private const int WorkFactor = 12;

    // Ek nakli hash, sirf FakeVerify ke liye
    private static readonly string DummyHash =
        BCrypt.Net.BCrypt.HashPassword("dummy-password-for-timing", WorkFactor);

    public string Hash(string password)
    {
        return BCrypt.Net.BCrypt.HashPassword(password, WorkFactor);
    }

    public bool Verify(string password, string hash)
    {
        try
        {
            return BCrypt.Net.BCrypt.Verify(password, hash);
        }
        catch (SaltParseException)
        {
            // hash kharab ho to login fail maano, crash nahi
            return false;
        }
    }

    public void FakeVerify(string password)
    {
        BCrypt.Net.BCrypt.Verify(password, DummyHash);
    }
}