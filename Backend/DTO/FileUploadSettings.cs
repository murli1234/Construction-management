namespace ProjectAdvertex.DTOs;

public class FileUploadSettings
{
    public long MaxFileSizeBytes { get; set; } = 10485760;

    public int PhotoMaxWidth { get; set; } = 1200;

    public int PhotoMaxHeight { get; set; } = 1200;

    public int PhotoQuality { get; set; } = 80;

    public string StoragePath { get; set; } = "Uploads/Employees";
}