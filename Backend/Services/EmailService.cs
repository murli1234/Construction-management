using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Options;
using MimeKit;
using ProjectAdvertex.Settings;

namespace ProjectAdvertex.Services;

public interface IEmailService
{
    // true = email gayi (ya development me print hui), false = fail. Isse kabhi exception nahi aayegi
    Task<bool> SendAsync(string toEmail, string toName, string subject, string textBody);
}

public class EmailService : IEmailService
{
    private readonly EmailSettings _settings;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IOptions<EmailSettings> options, ILogger<EmailService> logger)
    {
        _settings = options.Value;
        _logger = logger;
    }

    public async Task<bool> SendAsync(string toEmail, string toName, string subject, string textBody)
    {
        // Development mode: email nahi bhejte, Output window me print karte hain
        if (!_settings.Enabled)
        {
            _logger.LogWarning(
                "EMAIL (not sent, Email:Enabled is false)\nTo: {To}\nSubject: {Subject}\n\n{Body}\n",
                toEmail, subject, textBody);
            return true;
        }

        try
        {
            var message = new MimeMessage();
            message.From.Add(new MailboxAddress(_settings.FromName, _settings.FromEmail));
            message.To.Add(new MailboxAddress(toName, toEmail));
            message.Subject = subject;
            message.Body = new TextPart("plain") { Text = textBody };

            using var client = new SmtpClient();
            client.Timeout = 15000;

            await client.ConnectAsync(_settings.Host, _settings.Port, SecureSocketOptions.StartTls);
            await client.AuthenticateAsync(_settings.Username, _settings.Password);
            await client.SendAsync(message);
            await client.DisconnectAsync(true);

            return true;
        }
        catch (Exception ex)
        {
            // Email fail hone se asli kaam (password reset, permission save) nahi rukna chahiye
            _logger.LogError(ex, "Email could not be sent to {To}", toEmail);
            return false;
        }
    }
}