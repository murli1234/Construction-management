namespace ProjectAdvertex.DTOs;

// Employee list ki ek row
public class EmployeeAccountDto
{
    public int EmployeeId { get; set; }
    public string? EmpCode { get; set; }
    public string? FullName { get; set; }
    public int? UserId { get; set; }
    public string? LoginId { get; set; }
    public string? Email { get; set; }
    public bool? IsActive { get; set; }
    public int PermissionCount { get; set; }
}

public class EmployeePermissionRowDto
{
    public int PermissionId { get; set; }
    public string PermissionKey { get; set; } = "";
    public string Module { get; set; } = "";
    public string Action { get; set; } = "";
    public bool IsAllowed { get; set; }
}

public class EmployeePermissionsGetRequest
{
    public int UserId { get; set; }
}

public class EmployeePermissionsSaveRequest
{
    public int UserId { get; set; }
    public List<int>? PermissionIds { get; set; }
}

public class EmployeePermissionsSaveResult
{
    public int Result { get; set; }
    public string? Added { get; set; }
    public string? Removed { get; set; }
}
public class EmployeePermissionsRemoveRequest
{
    public int UserId { get; set; }
    public List<int>? PermissionIds { get; set; }
    public bool RemoveAll { get; set; }
}

public class EmployeePermissionsRemoveResult
{
    public int Result { get; set; }
    public string? Removed { get; set; }
}