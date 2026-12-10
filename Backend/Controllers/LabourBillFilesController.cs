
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
public class LabourBillFilesController : ControllerBase
{
    private readonly IDbConnection _db;
    private readonly FileUploadSettings _settings;
    private readonly IWebHostEnvironment _environment;
    private readonly IAuditLogWriter _auditLogWriter;

    public LabourBillFilesController(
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
    [RequestSizeLimit(12 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 12 * 1024 * 1024)]
    public async Task<IActionResult> Upload(
        [FromForm] LabourBillPhotoUploadDto dto,
        CancellationToken cancellationToken)
    {
        if (!await HasPermissionAsync("labour_bill.update"))
            return Forbidden("You do not have permission to upload labour bill photos.");

        if (dto.BillId <= 0)
            return BadRequest(new { message = "Valid bill ID is required." });

        if (dto.BillPhoto == null || dto.BillPhoto.Length == 0)
            return BadRequest(new { message = "Select a bill photo." });

        if (dto.BillPhoto.Length > _settings.MaxFileSizeBytes)
            return BadRequest(new { message = "Bill photo must not exceed 10 MB." });

        string? savedPhoto = null;

        var root = Path.GetFullPath(
            Path.Combine(_environment.ContentRootPath, "Uploads", "LabourBills"));

        try
        {
            await using var input = dto.BillPhoto.OpenReadStream();

            using var image = await Image.LoadAsync(input, cancellationToken);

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

            await using (var output = new FileStream(
                savedPhoto,
                FileMode.CreateNew,
                FileAccess.Write,
                FileShare.None,
                81920,
                useAsync: true))
            {
                await image.SaveAsJpegAsync(
                    output,
                    new JpegEncoder
                    {
                        Quality = Math.Clamp(_settings.PhotoQuality, 1, 100)
                    },
                    cancellationToken);
            }

            var photoPath = $"Uploads/LabourBills/Photos/{fileName}";

            var result = await _db.ExecuteScalarAsync<int>(
                "fn_labour_bill_update_photo",
                new
                {
                    p_id = dto.BillId,
                    p_bill_photo_url = photoPath
                },
                commandType: CommandType.StoredProcedure);

            if (result == 0)
            {
                DeleteIfExists(savedPhoto);
                return NotFound(new { message = "Labour bill not found." });
            }

            if (result != 1)
            {
                DeleteIfExists(savedPhoto);
                return StatusCode(500, new
                {
                    message = "Bill photo path could not be saved."
                });
            }

            await _auditLogWriter.LogAsync(
                action: "FILE_UPLOAD",
                module: "labour_bill",
                recordId: dto.BillId,
                recordName: $"Bill#{dto.BillId}",
                newValues: new { billPhotoUrl = photoPath }
            );

            return Ok(new
            {
                message = "Bill photo uploaded successfully.",
                billId = dto.BillId,
                billPhotoUrl = photoPath
            });
        }
        catch (UnknownImageFormatException)
        {
            DeleteIfExists(savedPhoto);
            return BadRequest(new
            {
                message = "Unsupported or invalid bill photo format."
            });
        }
        catch (InvalidImageContentException)
        {
            DeleteIfExists(savedPhoto);
            return BadRequest(new { message = "The bill photo is invalid." });
        }
        catch (Exception)
        {
            DeleteIfExists(savedPhoto);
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
