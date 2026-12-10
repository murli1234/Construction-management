using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore;

namespace ProjectAdvertex.Models;

public partial class AppDbContext : DbContext
{
    public AppDbContext()
    {
    }

    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public virtual DbSet<Employee> Employees { get; set; }

    public virtual DbSet<EmployeeAttendance> EmployeeAttendances { get; set; }

    public virtual DbSet<Expense> Expenses { get; set; }

    public virtual DbSet<ExpenseCategory> ExpenseCategories { get; set; }

    public virtual DbSet<Firm> Firms { get; set; }

    public virtual DbSet<Labour> Labours { get; set; }

    public virtual DbSet<LabourBill> LabourBills { get; set; }

    public virtual DbSet<LabourBillItem> LabourBillItems { get; set; }

    public virtual DbSet<PaymentCredit> PaymentCredits { get; set; }

    public virtual DbSet<PettyCash> PettyCashes { get; set; }

    public virtual DbSet<Site> Sites { get; set; }

    public virtual DbSet<Supplier> Suppliers { get; set; }

    public virtual DbSet<SupplierPayment> SupplierPayments { get; set; }

    public virtual DbSet<WorkType> WorkTypes { get; set; }

   
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Employee>(entity =>
        {
            entity.HasKey(e => e.EmployeeId).HasName("employees_pkey");

            entity.ToTable("employees");

            entity.HasIndex(e => e.EmpCode, "employees_emp_code_key").IsUnique();

            entity.Property(e => e.EmployeeId).HasColumnName("employee_id");
            entity.Property(e => e.BankAccountNo)
                .HasMaxLength(20)
                .HasColumnName("bank_account_no");
            entity.Property(e => e.ContactNo)
                .HasMaxLength(10)
                .HasColumnName("contact_no");
            entity.Property(e => e.EmpCode)
                .HasMaxLength(20)
                .HasColumnName("emp_code");
            entity.Property(e => e.FullName)
                .HasMaxLength(100)
                .HasColumnName("full_name");
            entity.Property(e => e.IfscCode)
                .HasMaxLength(11)
                .HasColumnName("ifsc_code");
            entity.Property(e => e.JoiningDate).HasColumnName("joining_date");
            entity.Property(e => e.PassbookFileUrl).HasColumnName("passbook_file_url");
        });

        modelBuilder.Entity<EmployeeAttendance>(entity =>
        {
            entity.HasKey(e => e.AttendanceId).HasName("employee_attendance_pkey");

            entity.ToTable("employee_attendance");

            entity.Property(e => e.AttendanceId).HasColumnName("attendance_id");
            entity.Property(e => e.AttendanceDate).HasColumnName("attendance_date");
            entity.Property(e => e.EmployeeId).HasColumnName("employee_id");
            entity.Property(e => e.Status)
                .HasMaxLength(10)
                .HasColumnName("status");

            entity.HasOne(d => d.Employee).WithMany(p => p.EmployeeAttendances)
                .HasForeignKey(d => d.EmployeeId)
                .HasConstraintName("employee_attendance_employee_id_fkey");
        });

        modelBuilder.Entity<Expense>(entity =>
        {
            entity.HasKey(e => e.ExpenseId).HasName("expenses_pkey");

            entity.ToTable("expenses");

            entity.Property(e => e.ExpenseId).HasColumnName("expense_id");
            entity.Property(e => e.Amount)
                .HasPrecision(12, 2)
                .HasColumnName("amount");
            entity.Property(e => e.CategoryId).HasColumnName("category_id");
            entity.Property(e => e.ExpenseDate).HasColumnName("expense_date");
            entity.Property(e => e.LabourId).HasColumnName("labour_id");
            entity.Property(e => e.PaidByEmployeeId).HasColumnName("paid_by_employee_id");
            entity.Property(e => e.Remark).HasColumnName("remark");
            entity.Property(e => e.SiteId).HasColumnName("site_id");

            entity.HasOne(d => d.Category).WithMany(p => p.Expenses)
                .HasForeignKey(d => d.CategoryId)
                .HasConstraintName("expenses_category_id_fkey");

            entity.HasOne(d => d.Labour).WithMany(p => p.Expenses)
                .HasForeignKey(d => d.LabourId)
                .HasConstraintName("expenses_labour_id_fkey");

            entity.HasOne(d => d.PaidByEmployee).WithMany(p => p.Expenses)
                .HasForeignKey(d => d.PaidByEmployeeId)
                .HasConstraintName("expenses_paid_by_employee_id_fkey");

            entity.HasOne(d => d.Site).WithMany(p => p.Expenses)
                .HasForeignKey(d => d.SiteId)
                .HasConstraintName("expenses_site_id_fkey");
        });

        modelBuilder.Entity<ExpenseCategory>(entity =>
        {
            entity.HasKey(e => e.CategoryId).HasName("expense_categories_pkey");

            entity.ToTable("expense_categories");

            entity.HasIndex(e => e.CategoryName, "expense_categories_category_name_key").IsUnique();

            entity.Property(e => e.CategoryId).HasColumnName("category_id");
            entity.Property(e => e.CategoryName)
                .HasMaxLength(50)
                .HasColumnName("category_name");
        });

        modelBuilder.Entity<Firm>(entity =>
        {
            entity.HasKey(e => e.FirmId).HasName("firms_pkey");

            entity.ToTable("firms");

            entity.HasIndex(e => e.FirmName, "firms_firm_name_key").IsUnique();

            entity.Property(e => e.FirmId).HasColumnName("firm_id");
            entity.Property(e => e.FirmName)
                .HasMaxLength(100)
                .HasColumnName("firm_name");
            entity.Property(e => e.FirmAddress)
    .HasMaxLength(200)
    .HasColumnName("firm_address");
            entity.Property(e => e.FirmContactNo)
                .HasMaxLength(13)
                .HasColumnName("firm_contact_no");
            entity.Property(e => e.GstNo)
                .HasMaxLength(15)
                .HasColumnName("gst_no");
        });

        modelBuilder.Entity<Labour>(entity =>
        {
            entity.HasKey(e => e.LabourId).HasName("labour_pkey");

            entity.ToTable("labour");

            entity.Property(e => e.LabourId).HasColumnName("labour_id");
            entity.Property(e => e.LabourName)
                .HasMaxLength(50)
                .HasColumnName("labour_name");
            entity.Property(e => e.Mobile)
                .HasMaxLength(13)
                .HasColumnName("mobile");
            entity.Property(e => e.RegistrationDate).HasColumnName("registration_date");
        });

        modelBuilder.Entity<LabourBill>(entity =>
        {
            entity.HasKey(e => e.BillId).HasName("labour_bills_pkey");

            entity.ToTable("labour_bills");

            entity.Property(e => e.BillId).HasColumnName("bill_id");
            entity.Property(e => e.BillDate).HasColumnName("bill_date");
            entity.Property(e => e.BillPhotoUrl).HasColumnName("bill_photo_url");
            entity.Property(e => e.LabourId).HasColumnName("labour_id");
            entity.Property(e => e.Remark).HasColumnName("remark");
            entity.Property(e => e.SiteId).HasColumnName("site_id");

            entity.HasOne(d => d.Labour).WithMany(p => p.LabourBills)
                .HasForeignKey(d => d.LabourId)
                .HasConstraintName("labour_bills_labour_id_fkey");

            entity.HasOne(d => d.Site).WithMany(p => p.LabourBills)
                .HasForeignKey(d => d.SiteId)
                .HasConstraintName("labour_bills_site_id_fkey");
        });

        modelBuilder.Entity<LabourBillItem>(entity =>
        {
            entity.HasKey(e => e.ItemId).HasName("labour_bill_items_pkey");

            entity.ToTable("labour_bill_items");

            entity.Property(e => e.ItemId).HasColumnName("item_id");
            entity.Property(e => e.Amount)
                .HasPrecision(12, 2)
                .HasColumnName("amount");
            entity.Property(e => e.BillId).HasColumnName("bill_id");
            entity.Property(e => e.Quantity)
                .HasPrecision(10, 2)
                .HasColumnName("quantity");
            entity.Property(e => e.Rate)
                .HasPrecision(10, 2)
                .HasColumnName("rate");
            entity.Property(e => e.WorkTypeId).HasColumnName("work_type_id");

            entity.HasOne(d => d.Bill).WithMany(p => p.LabourBillItems)
                .HasForeignKey(d => d.BillId)
                .HasConstraintName("labour_bill_items_bill_id_fkey");

            entity.HasOne(d => d.WorkType).WithMany(p => p.LabourBillItems)
                .HasForeignKey(d => d.WorkTypeId)
                .HasConstraintName("labour_bill_items_work_type_id_fkey");
        });

        modelBuilder.Entity<PaymentCredit>(entity =>
        {
            entity.HasKey(e => e.CreditId).HasName("payment_credit_pkey");

            entity.ToTable("payment_credit");

            entity.Property(e => e.CreditId).HasColumnName("credit_id");
            entity.Property(e => e.Amount)
                .HasPrecision(15, 2)
                .HasColumnName("amount");
            entity.Property(e => e.CreditDate).HasColumnName("credit_date");
            entity.Property(e => e.EmployeeId).HasColumnName("employee_id");
            entity.Property(e => e.Remark).HasColumnName("remark");
            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");

            entity.HasOne(d => d.Employee).WithMany(p => p.PaymentCredits)
                .HasForeignKey(d => d.EmployeeId)
                .HasConstraintName("payment_credit_employee_id_fkey");

            entity.HasOne(d => d.Supplier).WithMany(p => p.PaymentCredits)
                .HasForeignKey(d => d.SupplierId)
                .HasConstraintName("payment_credit_supplier_id_fkey");
        });

        modelBuilder.Entity<PettyCash>(entity =>
        {
            entity.HasKey(e => e.PettyCashId).HasName("petty_cash_pkey");

            entity.ToTable("petty_cash");

            entity.Property(e => e.PettyCashId).HasColumnName("petty_cash_id");
            entity.Property(e => e.Credit)
                .HasPrecision(12, 2)
                .HasColumnName("credit");
            entity.Property(e => e.Debit)
                .HasPrecision(12, 2)
                .HasColumnName("debit");
            entity.Property(e => e.EmployeeId).HasColumnName("employee_id");
            entity.Property(e => e.Remaining)
                .HasPrecision(12, 2)
                .HasColumnName("remaining");

            entity.HasOne(d => d.Employee).WithMany(p => p.PettyCashes)
                .HasForeignKey(d => d.EmployeeId)
                .HasConstraintName("petty_cash_employee_id_fkey");
        });

        modelBuilder.Entity<Site>(entity =>
        {
            entity.HasKey(e => e.SiteId).HasName("sites_pkey");

            entity.ToTable("sites");

            entity.HasIndex(e => e.SiteName, "sites_site_name_key").IsUnique();

            entity.Property(e => e.SiteId).HasColumnName("site_id");
            entity.Property(e => e.SiteName)
                .HasMaxLength(100)
                .HasColumnName("site_name");
        });

        modelBuilder.Entity<Supplier>(entity =>
        {
            entity.HasKey(e => e.SupplierId).HasName("suppliers_pkey");

            entity.ToTable("suppliers");

            entity.HasIndex(e => e.SupplierName, "suppliers_supplier_name_key").IsUnique();

            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");
            entity.Property(e => e.SupplierAddress)
                .HasMaxLength(200)
                .HasColumnName("supplier_address");
            entity.Property(e => e.SupplierContactNo)
                .HasMaxLength(13)
                .HasColumnName("supplier_contact_no");
            entity.Property(e => e.SupplierName)
                .HasMaxLength(50)
                .HasColumnName("supplier_name");
        });

        modelBuilder.Entity<SupplierPayment>(entity =>
        {
            entity.HasKey(e => e.PaymentId).HasName("supplier_payments_pkey");

            entity.ToTable("supplier_payments");

            entity.Property(e => e.PaymentId).HasColumnName("payment_id");
            entity.Property(e => e.Amount)
                .HasPrecision(12, 2)
                .HasColumnName("amount");
            entity.Property(e => e.FirmId).HasColumnName("firm_id");
            entity.Property(e => e.PaymentDate).HasColumnName("payment_date");
            entity.Property(e => e.SupplierId).HasColumnName("supplier_id");

            entity.HasOne(d => d.Firm).WithMany(p => p.SupplierPayments)
                .HasForeignKey(d => d.FirmId)
                .HasConstraintName("supplier_payments_firm_id_fkey");

            entity.HasOne(d => d.Supplier).WithMany(p => p.SupplierPayments)
                .HasForeignKey(d => d.SupplierId)
                .HasConstraintName("supplier_payments_supplier_id_fkey");
        });

        modelBuilder.Entity<WorkType>(entity =>
        {
            entity.HasKey(e => e.WorkTypeId).HasName("work_types_pkey");

            entity.ToTable("work_types");

            entity.HasIndex(e => e.WorkTypeName, "work_types_work_type_name_key").IsUnique();

            entity.Property(e => e.WorkTypeId).HasColumnName("work_type_id");
            entity.Property(e => e.WorkTypeName)
                .HasMaxLength(100)
                .HasColumnName("work_type_name");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
