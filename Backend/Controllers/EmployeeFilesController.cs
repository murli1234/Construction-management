
using System.Data;
using Dapper;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using ProjectAdvertex.Constants;
using ProjectAdvertex.DTOs;
using ProjectAdvertex.DTOs.Auth;
using ProjectAdvertex.Services;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.Processing;

namespace ProjectAdvertex.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class EmployeeFilesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly FileUploadSettings _settings;
    private readonly IWebHostEnvironment _environment;
    private readonly IAuditLogWriter _auditLogWriter;

    public EmployeeFilesController(
        IDbConnection db,
        IOptions<FileUploadSettings> options,
        IWebHostEnvironment environment,
        IAuditLogWriter auditLogWriter)
    {
        _db = db;
        _settings = options.Value;
        _environment = environment;
        _auditLogWriter = auditLogWriter;
    }

    [HttpPost("upload")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(22 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 22 * 1024 * 1024)]
    public async Task<IActionResult> Upload(
        [FromForm] EmployeeFileUploadDto dto,
        CancellationToken cancellationToken)
    {
        if (!await HasPermissionAsync("employee.update"))
            return Forbidden("You do not have permission to update employee files.");

        if (dto.EmployeeId <= 0)
            return BadRequest(new { message = "Valid employee ID is required." });

        if (dto.PhotoFile == null && dto.PassbookFile == null)
            return BadRequest(new { message = "Select a photo or passbook file." });

        if (dto.PhotoFile != null &&
            (dto.PhotoFile.Length == 0 ||
             dto.PhotoFile.Length > _settings.MaxFileSizeBytes))
        {
            return BadRequest(new { message = "Photo must be between 1 byte and 10 MB." });
        }

        if (dto.PassbookFile != null &&
            (dto.PassbookFile.Length == 0 ||
             dto.PassbookFile.Length > _settings.MaxFileSizeBytes))
        {
            return BadRequest(new { message = "Passbook must be between 1 byte and 10 MB." });
        }

        string? photoPath = null;
        string? passbookPath = null;
        string? savedPhoto = null;
        string? savedPassbook = null;

        var root = Path.GetFullPath(
            Path.Combine(_environment.ContentRootPath, _settings.StoragePath));

        try
        {
            // Employee Profile Photo
            if (dto.PhotoFile != null)
            {
                await using var input = dto.PhotoFile.OpenReadStream();

                using var image = await Image.LoadAsync(
                    input, cancellationToken);

                image.Mutate(x => x.Resize(new ResizeOptions
                {
                    Size = new Size(
                        _settings.PhotoMaxWidth,
                        _settings.PhotoMaxHeight),
                    Mode = ResizeMode.Max
                }));

                var photoDirectory = Path.Combine(root, "Photos");
                Directory.CreateDirectory(photoDirectory);

                var fileName = $"{Guid.NewGuid():N}.jpg";
                savedPhoto = Path.Combine(photoDirectory, fileName);

                await using var output = new FileStream(
                    savedPhoto,
                    FileMode.CreateNew,
                    FileAccess.Write,
                    FileShare.None,
                    81920,
                    useAsync: true);

                await image.SaveAsJpegAsync(
                    output,
                    new JpegEncoder
                    {
                        Quality = Math.Clamp(_settings.PhotoQuality, 1, 100)
                    },
                    cancellationToken);

                photoPath = $"{_settings.StoragePath}/Photos/{fileName}";
            }

            // Employee Passbook: PDF or Image
            if (dto.PassbookFile != null)
            {
                await using var input = dto.PassbookFile.OpenReadStream();
                using var memoryStream = new MemoryStream();

                await input.CopyToAsync(memoryStream, cancellationToken);

                var fileBytes = memoryStream.ToArray();

                var passbookDirectory = Path.Combine(root, "Passbooks");
                Directory.CreateDirectory(passbookDirectory);

                // Check PDF signature
                if (fileBytes.Length >= 5 &&
                    fileBytes.AsSpan(0, 5).SequenceEqual("%PDF-"u8))
                {
                    var fileName = $"{Guid.NewGuid():N}.pdf";
                    savedPassbook = Path.Combine(passbookDirectory, fileName);

                    await System.IO.File.WriteAllBytesAsync(
                        savedPassbook,
                        fileBytes,
                        cancellationToken);

                    passbookPath = $"{_settings.StoragePath}/Passbooks/{fileName}";
                }
                else
                {
                    // Validate and convert passbook image to JPEG
                    using var imageStream = new MemoryStream(fileBytes);

                    using var image = await Image.LoadAsync(
                        imageStream,
                        cancellationToken);

                    image.Mutate(x => x.Resize(new ResizeOptions
                    {
                        Size = new Size(
                            _settings.PhotoMaxWidth,
                            _settings.PhotoMaxHeight),
                        Mode = ResizeMode.Max
                    }));

                    var fileName = $"{Guid.NewGuid():N}.jpg";
                    savedPassbook = Path.Combine(passbookDirectory, fileName);

                    await using var output = new FileStream(
                        savedPassbook,
                        FileMode.CreateNew,
                        FileAccess.Write,
                        FileShare.None,
                        81920,
                        useAsync: true);

                    await image.SaveAsJpegAsync(
                        output,
                        new JpegEncoder
                        {
                            Quality = Math.Clamp(_settings.PhotoQuality, 1, 100)
                        },
                        cancellationToken);

                    passbookPath = $"{_settings.StoragePath}/Passbooks/{fileName}";
                }
            }

            // Save file paths in database
            var result = await _db.ExecuteScalarAsync<int>(
                "fn_employee_update_files",
                new
                {
                    p_id = dto.EmployeeId,
                    p_photo_file_url = photoPath,
                    p_passbook_file_url = passbookPath
                },
                commandType: CommandType.StoredProcedure);

            if (result == 0)
            {
                DeleteIfExists(savedPhoto);
                DeleteIfExists(savedPassbook);

                return NotFound(new { message = "Employee not found." });
            }

            if (result != 1)
            {
                DeleteIfExists(savedPhoto);
                DeleteIfExists(savedPassbook);

                return StatusCode(500, new
                {
                    message = "File paths could not be saved."
                });
            }

            // Audit Log
            await _auditLogWriter.LogAsync(
                action: "FILE_UPLOAD",
                module: "employee",
                recordId: dto.EmployeeId,
                recordName: $"Employee#{dto.EmployeeId}",
                newValues: new
                {
                    photoFileUrl = photoPath,
                    passbookFileUrl = passbookPath
                }
            );

            return Ok(new
            {
                message = "Files uploaded successfully.",
                employeeId = dto.EmployeeId,
                photoFileUrl = photoPath,
                passbookFileUrl = passbookPath
            });
        }
        catch (UnknownImageFormatException)
        {
            DeleteIfExists(savedPhoto);
            DeleteIfExists(savedPassbook);

            return BadRequest(new
            {
                message = "Unsupported file format. Passbook must be a valid PDF or supported image."
            });
        }
        catch (InvalidImageContentException)
        {
            DeleteIfExists(savedPhoto);
            DeleteIfExists(savedPassbook);

            return BadRequest(new
            {
                message = "The uploaded image is invalid or corrupted."
            });
        }
        catch (Exception)
        {
            DeleteIfExists(savedPhoto);
            DeleteIfExists(savedPassbook);

            return StatusCode(500, new
            {
                message = "Upload failed. Check server logs for details."
            });
        }
    }

    private int? GetActorId()
    {
        return int.TryParse(
            User.FindFirst(AuthClaims.UserId)?.Value,
            out var id)
            ? id
            : null;
    }

    private async Task<bool> HasPermissionAsync(string key)
    {
        var actorId = GetActorId();

        if (actorId == null)
            return false;

        var keys = await _db.QueryAsync<string>(
            DbFunctions.UserPermissionsGet,
            new { p_user_id = actorId.Value },
            commandType: CommandType.StoredProcedure);

        return keys.Contains(key, StringComparer.OrdinalIgnoreCase);
    }

    private ObjectResult Forbidden(string message)
    {
        return StatusCode(403, new { message });
    }

    private static void DeleteIfExists(string? path)
    {
        if (path != null && System.IO.File.Exists(path))
            System.IO.File.Delete(path);
    }
}
