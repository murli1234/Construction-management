-- Advertex schema + permission list (no business data). Run on an empty database.
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;

CREATE FUNCTION public.fn_audit_log_add(p_action character varying, p_user_id integer DEFAULT NULL::integer, p_user_name character varying DEFAULT NULL::character varying, p_module character varying DEFAULT NULL::character varying, p_record_id integer DEFAULT NULL::integer, p_record_name character varying DEFAULT NULL::character varying, p_old_values text DEFAULT NULL::text, p_new_values text DEFAULT NULL::text, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying, p_status character varying DEFAULT 'success'::character varying, p_details character varying DEFAULT NULL::character varying) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id bigint;
BEGIN
    INSERT INTO audit_logs (user_id, user_name, action, module, record_id, record_name,
                            old_values, new_values, ip_address, user_agent, status, details)
    VALUES (p_user_id, left(p_user_name, 150), p_action, p_module, p_record_id, left(p_record_name, 200),
            p_old_values::jsonb, p_new_values::jsonb, left(p_ip, 60), left(p_user_agent, 300),
            COALESCE(p_status, 'success'), left(p_details, 500))
    RETURNING log_id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_audit_log_get_all(p_page_number integer DEFAULT 1, p_page_size integer DEFAULT 20, p_user_id integer DEFAULT NULL::integer, p_action character varying DEFAULT NULL::character varying, p_module character varying DEFAULT NULL::character varying, p_status character varying DEFAULT NULL::character varying, p_from_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_to_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_search character varying DEFAULT NULL::character varying) RETURNS TABLE(log_id bigint, created_at timestamp with time zone, user_id integer, user_name character varying, action character varying, module character varying, record_id integer, record_name character varying, old_values text, new_values text, ip_address character varying, user_agent character varying, status character varying, details character varying, total_records bigint)
    LANGUAGE sql
    AS $$
    SELECT
        a.log_id,
        a.created_at,
        a.user_id,
        a.user_name,
        a.action,
        a.module,
        a.record_id,
        a.record_name,
        a.old_values::text,
        a.new_values::text,
        a.ip_address,
        a.user_agent,
        a.status,
        a.details,
        COUNT(*) OVER() AS total_records
    FROM public.audit_logs a
    WHERE
        (p_user_id IS NULL OR a.user_id = p_user_id)
        AND (NULLIF(p_action, '') IS NULL OR LOWER(a.action) = LOWER(p_action))
        AND (NULLIF(p_module, '') IS NULL OR LOWER(a.module) = LOWER(p_module))
        AND (NULLIF(p_status, '') IS NULL OR LOWER(a.status) = LOWER(p_status))
        AND (p_from_date IS NULL OR a.created_at >= p_from_date)
        AND (p_to_date IS NULL OR a.created_at <= p_to_date)
        AND (
            NULLIF(p_search, '') IS NULL
            OR a.user_name ILIKE '%' || p_search || '%'
            OR a.record_name ILIKE '%' || p_search || '%'
            OR a.details ILIKE '%' || p_search || '%'
        )
    ORDER BY a.created_at DESC, a.log_id DESC
    LIMIT GREATEST(1, LEAST(COALESCE(p_page_size, 20), 100))
    OFFSET (GREATEST(COALESCE(p_page_number, 1), 1) - 1)
           * GREATEST(1, LEAST(COALESCE(p_page_size, 20), 100));
$$;

CREATE FUNCTION public.fn_audit_log_get_by_id(p_id bigint) RETURNS TABLE(log_id bigint, created_at timestamp with time zone, user_id integer, user_name character varying, action character varying, module character varying, record_id integer, record_name character varying, old_values text, new_values text, ip_address character varying, user_agent character varying, status character varying, details character varying)
    LANGUAGE sql
    AS $$
    SELECT a.log_id, a.created_at, a.user_id, a.user_name,
           a.action, a.module, a.record_id, a.record_name,
           a.old_values::text, a.new_values::text, a.ip_address, a.user_agent,
           a.status, a.details
    FROM audit_logs a
    WHERE a.log_id = p_id;
$$;

CREATE FUNCTION public.fn_employee_accounts_get_all(p_search character varying) RETURNS TABLE(employee_id integer, emp_code character varying, full_name character varying, user_id integer, login_id character varying, email character varying, is_active boolean, permission_count integer)
    LANGUAGE sql
    AS $$
    SELECT
        e.employee_id,
        e.emp_code,
        e.full_name,
        u.user_id,
        u.login_id,
        u.email,
        u.is_active,
        (
            SELECT COUNT(*)::int
            FROM public.user_permissions up
            WHERE up.user_id = u.user_id
              AND up.is_allowed = true
        )
    FROM public.employees e
    LEFT JOIN public.users u
        ON u.employee_id = e.employee_id
    WHERE COALESCE(p_search, '') = ''
       OR e.full_name ILIKE '%' || p_search || '%'
       OR e.emp_code ILIKE '%' || p_search || '%'
       OR u.login_id ILIKE '%' || p_search || '%'
    ORDER BY e.full_name;
$$;

CREATE FUNCTION public.fn_employee_attendance_create(p_employee_id integer, p_attendance_date date, p_status character varying, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
BEGIN
    INSERT INTO employee_attendance (
        employee_id,
        attendance_date,
        status
    )
    VALUES (
        p_employee_id,
        p_attendance_date,
        NULLIF(BTRIM(p_status), '')
    )
    RETURNING attendance_id INTO v_new_id;

    RETURN v_new_id;
END;
$$;

CREATE FUNCTION public.fn_employee_attendance_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM employee_attendance
    WHERE attendance_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_employee_attendance_get_all(p_search character varying) RETURNS TABLE(attendance_id integer, employee_id integer, attendance_date date, status character varying)
    LANGUAGE sql
    AS $$
    SELECT
        a.attendance_id,
        a.employee_id,
        a.attendance_date,
        a.status
    FROM employee_attendance a
    LEFT JOIN employees e
        ON e.employee_id = a.employee_id
    WHERE COALESCE(p_search, '') = ''
       OR COALESCE(e.full_name, '') ILIKE '%' || p_search || '%'
       OR COALESCE(a.status, '') ILIKE '%' || p_search || '%'
       OR COALESCE(a.attendance_date::TEXT, '') ILIKE '%' || p_search || '%'
    ORDER BY a.attendance_date DESC, a.attendance_id DESC;
$$;

CREATE FUNCTION public.fn_employee_attendance_get_by_id(p_id integer) RETURNS TABLE(attendance_id integer, employee_id integer, attendance_date date, status character varying)
    LANGUAGE sql
    AS $$
    SELECT
        a.attendance_id,
        a.employee_id,
        a.attendance_date,
        a.status
    FROM employee_attendance a
    WHERE a.attendance_id = p_id;
$$;

CREATE FUNCTION public.fn_employee_attendance_update(p_id integer, p_employee_id integer, p_attendance_date date, p_status character varying, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE employee_attendance
    SET
        employee_id = p_employee_id,
        attendance_date = p_attendance_date,
        status = NULLIF(BTRIM(p_status), '')
    WHERE attendance_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_employee_create(p_emp_code character varying, p_full_name character varying, p_contact_no character varying, p_joining_date date, p_bank_account_no character varying, p_ifsc_code character varying, p_passbook_file_url text, p_actor_id integer DEFAULT NULL::integer, p_address character varying DEFAULT NULL::character varying, p_photo_file_url text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
    v_emp_code VARCHAR(50);
BEGIN
    -- Generate Employee Code automatically if not supplied
    v_emp_code := COALESCE(
        NULLIF(BTRIM(p_emp_code), ''),
        'EMP-' || NEXTVAL('public.employee_emp_code_seq')::TEXT
    );

    INSERT INTO public.employees (
        emp_code,
        full_name,
        contact_no,
        joining_date,
        bank_account_no,
        ifsc_code,
        passbook_file_url,
        address,
        photo_file_url
    )
    VALUES (
        v_emp_code,
        NULLIF(BTRIM(p_full_name), ''),
        NULLIF(BTRIM(p_contact_no), ''),
        p_joining_date,
        NULLIF(BTRIM(p_bank_account_no), ''),
        NULLIF(BTRIM(p_ifsc_code), ''),
        NULLIF(BTRIM(p_passbook_file_url), ''),
        NULLIF(BTRIM(p_address), ''),
        NULLIF(BTRIM(p_photo_file_url), '')
    )
    RETURNING employee_id INTO v_new_id;

    RETURN v_new_id;

EXCEPTION
    WHEN unique_violation THEN
        RETURN -3;
END;
$$;

CREATE FUNCTION public.fn_employee_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_rows INTEGER;
    v_has_records BOOLEAN;
BEGIN
    -- Check employee exists and is active
    IF NOT EXISTS (
        SELECT 1
        FROM public.employees
        WHERE employee_id = p_id
          AND is_active = TRUE
    ) THEN
        RETURN 0;
    END IF;

    -- Check linked business records
    SELECT EXISTS (
        SELECT 1 FROM public.employee_attendance
        WHERE employee_id = p_id

        UNION ALL

        SELECT 1 FROM public.expenses
        WHERE paid_by_employee_id = p_id

        UNION ALL

        SELECT 1 FROM public.payment_credit
        WHERE employee_id = p_id

        UNION ALL

        SELECT 1 FROM public.petty_cash
        WHERE employee_id = p_id
    )
    INTO v_has_records;

    IF v_has_records THEN

        -- Preserve historical records
        UPDATE public.employees
        SET is_active = FALSE
        WHERE employee_id = p_id
          AND is_active = TRUE;

        RETURN 2;

    ELSE

        -- No business records: permanent delete
        DELETE FROM public.employees
        WHERE employee_id = p_id;

        GET DIAGNOSTICS v_rows = ROW_COUNT;

        IF v_rows = 0 THEN
            RETURN 0;
        END IF;

        RETURN 1;

    END IF;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_employee_get_all(p_search character varying) RETURNS TABLE(employee_id integer, emp_code character varying, full_name character varying, contact_no character varying, joining_date date, bank_account_no character varying, ifsc_code character varying, passbook_file_url text, address character varying, photo_file_url text, user_id integer)
    LANGUAGE sql
    AS $$
    SELECT
        e.employee_id,
        e.emp_code,
        e.full_name,
        e.contact_no,
        e.joining_date,
        e.bank_account_no,
        e.ifsc_code,
        e.passbook_file_url,
        e.address,
        e.photo_file_url,
        u.user_id
    FROM employees e
    LEFT JOIN users u ON u.employee_id = e.employee_id
    WHERE e.is_active = TRUE
      AND (
          COALESCE(p_search, '') = ''
          OR COALESCE(e.emp_code, '') ILIKE '%' || p_search || '%'
          OR COALESCE(e.full_name, '') ILIKE '%' || p_search || '%'
          OR COALESCE(e.contact_no, '') ILIKE '%' || p_search || '%'
      )
    ORDER BY e.employee_id DESC;
$$;

CREATE FUNCTION public.fn_employee_get_by_id(p_id integer) RETURNS TABLE(employee_id integer, emp_code character varying, full_name character varying, contact_no character varying, joining_date date, bank_account_no character varying, ifsc_code character varying, passbook_file_url text, address character varying, photo_file_url text, user_id integer)
    LANGUAGE sql
    AS $$
    SELECT
        e.employee_id,
        e.emp_code,
        e.full_name,
        e.contact_no,
        e.joining_date,
        e.bank_account_no,
        e.ifsc_code,
        e.passbook_file_url,
        e.address,
        e.photo_file_url,
        u.user_id
    FROM employees e
    LEFT JOIN users u ON u.employee_id = e.employee_id
    WHERE e.employee_id = p_id
      AND e.is_active = TRUE;
$$;

CREATE FUNCTION public.fn_employee_permissions_get(p_user_id integer) RETURNS TABLE(permission_id integer, permission_key character varying, module character varying, action character varying, is_allowed boolean)
    LANGUAGE sql
    AS $$
    SELECT p.permission_id, p.permission_key, p.module, p.action,
           COALESCE(up.is_allowed, false)
    FROM permissions p
    LEFT JOIN user_permissions up
           ON up.permission_id = p.permission_id AND up.user_id = p_user_id
    ORDER BY p.module,
             CASE p.action WHEN 'view' THEN 1 WHEN 'create' THEN 2
                           WHEN 'update' THEN 3 WHEN 'delete' THEN 4 ELSE 5 END;
$$;

CREATE FUNCTION public.fn_employee_permissions_remove(p_user_id integer, p_permission_ids text, p_remove_all boolean, p_actor_id integer) RETURNS TABLE(result integer, removed text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_ids     int[];
    v_target  int[];
    v_removed text;
BEGIN
    PERFORM 1
    FROM public.users u
    WHERE u.user_id = p_user_id
    FOR UPDATE;

    -- Validate active user
    IF NOT EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.user_id = p_user_id
          AND u.is_active = true
    ) THEN
        RETURN QUERY SELECT 0, NULL::text;
        RETURN;
    END IF;

    -- Prevent self permission changes
    IF p_actor_id IS NULL OR p_actor_id = p_user_id THEN
        RETURN QUERY SELECT -3, NULL::text;
        RETURN;
    END IF;

    -- Protect System Admin account
    IF EXISTS (
        SELECT 1
        FROM public.users u
        WHERE u.user_id = p_user_id
          AND u.is_system_admin = true
    ) THEN
        RETURN QUERY SELECT -6, NULL::text;
        RETURN;
    END IF;

    IF COALESCE(p_remove_all, false) THEN
        v_target := ARRAY(
            SELECT up.permission_id
            FROM public.user_permissions up
            WHERE up.user_id = p_user_id
              AND up.is_allowed = true
        );
    ELSE
        v_ids := ARRAY(
            SELECT DISTINCT trim(t)::int
            FROM unnest(
                string_to_array(NULLIF(trim(p_permission_ids), ''), ',')
            ) AS t
            WHERE trim(t) <> ''
        );

        IF v_ids IS NULL
           OR cardinality(v_ids) = 0
           OR EXISTS (
                SELECT 1
                FROM unnest(v_ids) AS n(pid)
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM public.permissions p
                    WHERE p.permission_id = n.pid
                )
           )
        THEN
            RETURN QUERY SELECT -2, NULL::text;
            RETURN;
        END IF;

        -- View permission remove karne par same module ki
        -- baaki permissions bhi remove hongi
        v_target := ARRAY(
            SELECT DISTINCT p.permission_id
            FROM public.permissions p
            WHERE p.permission_id = ANY(v_ids)
               OR p.module IN (
                    SELECT m.module
                    FROM public.permissions m
                    WHERE m.permission_id = ANY(v_ids)
                      AND m.action = 'view'
               )
        );
    END IF;

    SELECT string_agg(
        p.permission_key,
        ',' ORDER BY p.permission_key
    )
    INTO v_removed
    FROM public.user_permissions up
    JOIN public.permissions p
      ON p.permission_id = up.permission_id
    WHERE up.user_id = p_user_id
      AND up.is_allowed = true
      AND up.permission_id = ANY(v_target);

    DELETE FROM public.user_permissions up
    WHERE up.user_id = p_user_id
      AND up.permission_id = ANY(v_target);

    RETURN QUERY SELECT 1, v_removed;
END;
$$;

CREATE FUNCTION public.fn_employee_permissions_save(p_user_id integer, p_permission_ids text, p_actor_id integer) RETURNS TABLE(result integer, added text, removed text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new     int[];
    v_old     int[];
    v_added   text;
    v_removed text;
BEGIN
    PERFORM 1
    FROM users u
    WHERE u.user_id = p_user_id
    FOR UPDATE;

    IF NOT EXISTS (
        SELECT 1 FROM users u
        WHERE u.user_id = p_user_id
          AND u.is_active
    ) THEN
        RETURN QUERY SELECT 0, NULL::text, NULL::text;
        RETURN;
    END IF;

    IF p_actor_id IS NULL OR p_actor_id = p_user_id THEN
        RETURN QUERY SELECT -3, NULL::text, NULL::text;
        RETURN;
    END IF;

    -- Protect System Admin account
    IF EXISTS (
        SELECT 1
        FROM users u
        WHERE u.user_id = p_user_id
          AND u.is_system_admin = TRUE
    ) THEN
        RETURN QUERY SELECT -6, NULL::text, NULL::text;
        RETURN;
    END IF;

    v_new := ARRAY(
        SELECT DISTINCT trim(t)::int
        FROM unnest(
            string_to_array(NULLIF(trim(p_permission_ids), ''), ',')
        ) AS t
        WHERE trim(t) <> ''
    );

    IF EXISTS (
        SELECT 1
        FROM unnest(v_new) AS n(pid)
        WHERE NOT EXISTS (
            SELECT 1
            FROM permissions p
            WHERE p.permission_id = n.pid
        )
    ) THEN
        RETURN QUERY SELECT -2, NULL::text, NULL::text;
        RETURN;
    END IF;

    v_old := ARRAY(
        SELECT up.permission_id
        FROM user_permissions up
        WHERE up.user_id = p_user_id
          AND up.is_allowed
    );

    IF EXISTS (
        SELECT 1
        FROM permissions p
        WHERE p.permission_id = ANY(v_new)
          AND NOT (p.permission_id = ANY(v_old))
          AND p.permission_key NOT IN (
              SELECT g.permission_key
              FROM fn_user_permissions_get(p_actor_id) g
          )
    ) THEN
        RETURN QUERY SELECT -4, NULL::text, NULL::text;
        RETURN;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM permissions p
        WHERE p.permission_id = ANY(v_new)
          AND p.action <> 'view'
          AND NOT EXISTS (
              SELECT 1
              FROM permissions v
              WHERE v.module = p.module
                AND v.action = 'view'
                AND v.permission_id = ANY(v_new)
          )
    ) THEN
        RETURN QUERY SELECT -5, NULL::text, NULL::text;
        RETURN;
    END IF;

    SELECT string_agg(p.permission_key, ',' ORDER BY p.permission_key)
    INTO v_added
    FROM permissions p
    WHERE p.permission_id = ANY(v_new)
      AND NOT (p.permission_id = ANY(v_old));

    SELECT string_agg(p.permission_key, ',' ORDER BY p.permission_key)
    INTO v_removed
    FROM permissions p
    WHERE p.permission_id = ANY(v_old)
      AND NOT (p.permission_id = ANY(v_new));

    IF v_added IS NOT NULL OR v_removed IS NOT NULL THEN
        DELETE FROM user_permissions up
        WHERE up.user_id = p_user_id;

        INSERT INTO user_permissions (
            user_id,
            permission_id,
            is_allowed
        )
        SELECT p_user_id, n.pid, true
        FROM unnest(v_new) AS n(pid);
    END IF;

    RETURN QUERY SELECT 1, v_added, v_removed;
END;
$$;

CREATE FUNCTION public.fn_employee_update(p_id integer, p_emp_code character varying, p_full_name character varying, p_contact_no character varying, p_joining_date date, p_bank_account_no character varying, p_ifsc_code character varying, p_passbook_file_url text, p_actor_id integer DEFAULT NULL::integer, p_address character varying DEFAULT NULL::character varying, p_photo_file_url text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_rows INTEGER;
BEGIN
    UPDATE employees
    SET
        emp_code = NULLIF(BTRIM(p_emp_code), ''),
        full_name = NULLIF(BTRIM(p_full_name), ''),
        contact_no = NULLIF(BTRIM(p_contact_no), ''),
        joining_date = p_joining_date,
        bank_account_no = NULLIF(BTRIM(p_bank_account_no), ''),
        ifsc_code = NULLIF(BTRIM(p_ifsc_code), ''),
        passbook_file_url = NULLIF(BTRIM(p_passbook_file_url), ''),
        address = NULLIF(BTRIM(p_address), ''),
        photo_file_url = NULLIF(BTRIM(p_photo_file_url), '')
    WHERE employee_id = p_id;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows = 0 THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN unique_violation THEN
        RETURN -3;
END;
$$;

CREATE FUNCTION public.fn_employee_update_files(p_id integer, p_photo_file_url text, p_passbook_file_url text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_rows integer;
BEGIN
    UPDATE public.employees
    SET
        photo_file_url = COALESCE(
            p_photo_file_url,
            photo_file_url
        ),
        passbook_file_url = COALESCE(
            p_passbook_file_url,
            passbook_file_url
        )
    WHERE employee_id = p_id;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows = 0 THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_expense_category_create(p_name character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id integer;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.expense_categories
        WHERE LOWER(TRIM(category_name)) = LOWER(TRIM(p_name))
    ) THEN
        RETURN -1;
    END IF;

    INSERT INTO public.expense_categories (category_name)
    VALUES (TRIM(p_name))
    RETURNING category_id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_expense_category_delete(p_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM expense_categories WHERE category_id = p_id) THEN
        RETURN 0;
    END IF;

    DELETE FROM expense_categories WHERE category_id = p_id;
    RETURN 1;
EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_expense_category_get_all(p_search character varying) RETURNS TABLE(category_id integer, category_name character varying)
    LANGUAGE sql
    AS $$
    SELECT ec.category_id, ec.category_name
    FROM expense_categories ec
    WHERE COALESCE(p_search, '') = ''
       OR ec.category_name ILIKE '%' || p_search || '%'
    ORDER BY ec.category_id;
$$;

CREATE FUNCTION public.fn_expense_category_get_by_id(p_id integer) RETURNS TABLE(category_id integer, category_name character varying)
    LANGUAGE sql
    AS $$
    SELECT c.category_id, c.category_name
    FROM expense_categories c
    WHERE c.category_id = p_id;
$$;

CREATE FUNCTION public.fn_expense_category_update(p_id integer, p_name character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.expense_categories
        WHERE category_id = p_id
    ) THEN
        RETURN 0;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.expense_categories
        WHERE LOWER(TRIM(category_name)) = LOWER(TRIM(p_name))
          AND category_id <> p_id
    ) THEN
        RETURN -1;
    END IF;

    UPDATE public.expense_categories
    SET category_name = TRIM(p_name)
    WHERE category_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_expense_create(p_expense_date date, p_site_id integer, p_category_id integer, p_labour_id integer, p_amount numeric, p_remark text, p_paid_by_employee_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
BEGIN
    INSERT INTO expenses (
        expense_date,
        site_id,
        category_id,
        labour_id,
        amount,
        remark,
        paid_by_employee_id
    )
    VALUES (
        p_expense_date,
        p_site_id,
        p_category_id,
        p_labour_id,
        p_amount,
        NULLIF(BTRIM(p_remark), ''),
        p_paid_by_employee_id
    )
    RETURNING expenses.expense_id INTO v_new_id;

    RETURN v_new_id;
END;
$$;

CREATE FUNCTION public.fn_expense_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_rows INTEGER;
BEGIN
    DELETE FROM expenses
    WHERE expense_id = p_id;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows = 0 THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_expense_get_all(p_search character varying) RETURNS TABLE(expense_id integer, expense_date date, site_id integer, category_id integer, labour_id integer, amount numeric, remark text, paid_by_employee_id integer)
    LANGUAGE sql
    AS $$
    SELECT
        e.expense_id,
        e.expense_date,
        e.site_id,
        e.category_id,
        e.labour_id,
        e.amount,
        e.remark,
        e.paid_by_employee_id
    FROM expenses e
    LEFT JOIN sites s
        ON s.site_id = e.site_id
    LEFT JOIN expense_categories c
        ON c.category_id = e.category_id
    LEFT JOIN labour l
        ON l.labour_id = e.labour_id
    LEFT JOIN employees emp
        ON emp.employee_id = e.paid_by_employee_id
    WHERE COALESCE(p_search, '') = ''
       OR COALESCE(e.remark, '') ILIKE '%' || p_search || '%'
       OR COALESCE(e.expense_date::TEXT, '') ILIKE '%' || p_search || '%'
       OR COALESCE(e.amount::TEXT, '') ILIKE '%' || p_search || '%'
       OR COALESCE(s.site_name, '') ILIKE '%' || p_search || '%'
       OR COALESCE(c.category_name, '') ILIKE '%' || p_search || '%'
       OR COALESCE(l.labour_name, '') ILIKE '%' || p_search || '%'
       OR COALESCE(emp.full_name, '') ILIKE '%' || p_search || '%'
    ORDER BY e.expense_id DESC;
$$;

CREATE FUNCTION public.fn_expense_get_by_id(p_id integer) RETURNS TABLE(expense_id integer, expense_date date, site_id integer, category_id integer, labour_id integer, amount numeric, remark text, paid_by_employee_id integer)
    LANGUAGE sql
    AS $$
    SELECT
        e.expense_id,
        e.expense_date,
        e.site_id,
        e.category_id,
        e.labour_id,
        e.amount,
        e.remark,
        e.paid_by_employee_id
    FROM expenses e
    WHERE e.expense_id = p_id;
$$;

CREATE FUNCTION public.fn_expense_update(p_id integer, p_expense_date date, p_site_id integer, p_category_id integer, p_labour_id integer, p_amount numeric, p_remark text, p_paid_by_employee_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_rows INTEGER;
BEGIN
    UPDATE expenses
    SET
        expense_date = p_expense_date,
        site_id = p_site_id,
        category_id = p_category_id,
        labour_id = p_labour_id,
        amount = p_amount,
        remark = NULLIF(BTRIM(p_remark), ''),
        paid_by_employee_id = p_paid_by_employee_id
    WHERE expense_id = p_id;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows = 0 THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_firm_create(p_name character varying, p_address character varying, p_contact_no character varying, p_gst_no character varying, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id int;
BEGIN
    IF EXISTS (SELECT 1 FROM firms WHERE lower(firm_name) = lower(p_name)) THEN
        RETURN -1;
    END IF;

    IF p_gst_no IS NOT NULL AND EXISTS (SELECT 1 FROM firms WHERE upper(gst_no) = upper(p_gst_no)) THEN
        RETURN -3;
    END IF;

    INSERT INTO firms (firm_name, firm_address, firm_contact_no, gst_no)
    VALUES (p_name, p_address, p_contact_no, p_gst_no)
    RETURNING firm_id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_firm_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM firms WHERE firm_id = p_id) THEN
        RETURN 0;
    END IF;

    DELETE FROM firms WHERE firm_id = p_id;
    RETURN 1;
EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_firm_get_all(p_search character varying) RETURNS TABLE(firm_id integer, firm_name character varying, firm_address character varying, firm_contact_no character varying, gst_no character varying)
    LANGUAGE sql
    AS $$
    SELECT f.firm_id, f.firm_name, f.firm_address, f.firm_contact_no, f.gst_no
    FROM firms f
    WHERE p_search = ''
       OR f.firm_name       ILIKE '%' || p_search || '%'
       OR f.firm_contact_no ILIKE '%' || p_search || '%'
       OR f.gst_no          ILIKE '%' || p_search || '%'
    ORDER BY f.firm_name;
$$;

CREATE FUNCTION public.fn_firm_get_by_id(p_id integer) RETURNS TABLE(firm_id integer, firm_name character varying, firm_address character varying, firm_contact_no character varying, gst_no character varying)
    LANGUAGE sql
    AS $$
    SELECT f.firm_id, f.firm_name, f.firm_address, f.firm_contact_no, f.gst_no
    FROM firms f
    WHERE f.firm_id = p_id;
$$;

CREATE FUNCTION public.fn_firm_update(p_id integer, p_name character varying, p_address character varying, p_contact_no character varying, p_gst_no character varying, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM firms WHERE firm_id = p_id) THEN
        RETURN 0;
    END IF;

    IF EXISTS (SELECT 1 FROM firms WHERE lower(firm_name) = lower(p_name) AND firm_id <> p_id) THEN
        RETURN -1;
    END IF;

    IF p_gst_no IS NOT NULL
       AND EXISTS (SELECT 1 FROM firms WHERE upper(gst_no) = upper(p_gst_no) AND firm_id <> p_id) THEN
        RETURN -3;
    END IF;

    UPDATE firms
    SET firm_name = p_name, firm_address = p_address,
        firm_contact_no = p_contact_no, gst_no = p_gst_no
    WHERE firm_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_labour_bill_create(p_bill_date date, p_site_id integer, p_labour_id integer, p_remark text, p_bill_photo_url text, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
BEGIN
    INSERT INTO labour_bills (
        bill_date,
        site_id,
        labour_id,
        remark,
        bill_photo_url
    )
    VALUES (
        p_bill_date,
        p_site_id,
        p_labour_id,
        NULLIF(BTRIM(p_remark), ''),
        NULLIF(BTRIM(p_bill_photo_url), '')
    )
    RETURNING labour_bills.bill_id INTO v_new_id;

    RETURN v_new_id;
END;
$$;

CREATE FUNCTION public.fn_labour_bill_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM labour_bills
    WHERE bill_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_labour_bill_get_all(p_search character varying) RETURNS TABLE(bill_id integer, bill_date date, site_id integer, labour_id integer, remark text, bill_photo_url text)
    LANGUAGE sql
    AS $$
    SELECT
        b.bill_id,
        b.bill_date,
        b.site_id,
        b.labour_id,
        b.remark,
        b.bill_photo_url
    FROM labour_bills b
    LEFT JOIN sites s ON s.site_id = b.site_id
    LEFT JOIN labour l ON l.labour_id = b.labour_id
    WHERE COALESCE(p_search, '') = ''
       OR COALESCE(b.remark, '') ILIKE '%' || p_search || '%'
       OR COALESCE(b.bill_date::TEXT, '') ILIKE '%' || p_search || '%'
       OR COALESCE(s.site_name, '') ILIKE '%' || p_search || '%'
       OR COALESCE(l.labour_name, '') ILIKE '%' || p_search || '%'
    ORDER BY b.bill_id DESC;
$$;

CREATE FUNCTION public.fn_labour_bill_get_by_id(p_id integer) RETURNS TABLE(bill_id integer, bill_date date, site_id integer, labour_id integer, remark text, bill_photo_url text)
    LANGUAGE sql
    AS $$
    SELECT
        b.bill_id,
        b.bill_date,
        b.site_id,
        b.labour_id,
        b.remark,
        b.bill_photo_url
    FROM labour_bills b
    WHERE b.bill_id = p_id;
$$;

CREATE FUNCTION public.fn_labour_bill_item_create(p_bill_id integer, p_work_type_id integer, p_quantity numeric, p_rate numeric, p_amount numeric, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
BEGIN
    INSERT INTO labour_bill_items (
        bill_id,
        work_type_id,
        quantity,
        rate,
        amount
    )
    VALUES (
        p_bill_id,
        p_work_type_id,
        p_quantity,
        p_rate,
        p_amount
    )
    RETURNING labour_bill_items.item_id INTO v_new_id;

    RETURN v_new_id;
END;
$$;

CREATE FUNCTION public.fn_labour_bill_item_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM labour_bill_items
    WHERE item_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_labour_bill_item_get_all(p_search character varying) RETURNS TABLE(item_id integer, bill_id integer, work_type_id integer, quantity numeric, rate numeric, amount numeric)
    LANGUAGE sql
    AS $$
    SELECT
        i.item_id,
        i.bill_id,
        i.work_type_id,
        i.quantity,
        i.rate,
        i.amount
    FROM labour_bill_items i
    LEFT JOIN work_types w ON w.work_type_id = i.work_type_id
    WHERE COALESCE(p_search, '') = ''
       OR COALESCE(i.bill_id::TEXT, '') ILIKE '%' || p_search || '%'
       OR COALESCE(w.work_type_name, '') ILIKE '%' || p_search || '%'
    ORDER BY i.item_id DESC;
$$;

CREATE FUNCTION public.fn_labour_bill_item_get_by_id(p_id integer) RETURNS TABLE(item_id integer, bill_id integer, work_type_id integer, quantity numeric, rate numeric, amount numeric)
    LANGUAGE sql
    AS $$
    SELECT
        i.item_id,
        i.bill_id,
        i.work_type_id,
        i.quantity,
        i.rate,
        i.amount
    FROM labour_bill_items i
    WHERE i.item_id = p_id;
$$;

CREATE FUNCTION public.fn_labour_bill_item_update(p_id integer, p_bill_id integer, p_work_type_id integer, p_quantity numeric, p_rate numeric, p_amount numeric, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE labour_bill_items
    SET
        bill_id = p_bill_id,
        work_type_id = p_work_type_id,
        quantity = p_quantity,
        rate = p_rate,
        amount = p_amount
    WHERE item_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_labour_bill_update(p_id integer, p_bill_date date, p_site_id integer, p_labour_id integer, p_remark text, p_bill_photo_url text, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE labour_bills
    SET
        bill_date = p_bill_date,
        site_id = p_site_id,
        labour_id = p_labour_id,
        remark = NULLIF(BTRIM(p_remark), ''),
        bill_photo_url = NULLIF(BTRIM(p_bill_photo_url), '')
    WHERE bill_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_labour_bill_update_photo(p_id integer, p_bill_photo_url text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_rows integer;
BEGIN
    UPDATE public.labour_bills
    SET bill_photo_url = p_bill_photo_url
    WHERE bill_id = p_id;

    GET DIAGNOSTICS v_rows = ROW_COUNT;

    IF v_rows = 0 THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_labour_create(p_labour_name character varying, p_registration_date date, p_mobile character varying, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM labour l
        WHERE LOWER(l.labour_name) = LOWER(BTRIM(p_labour_name))
    ) THEN
        RETURN -1;
    END IF;

    INSERT INTO labour (
        labour_name,
        registration_date,
        mobile
    )
    VALUES (
        NULLIF(BTRIM(p_labour_name), ''),
        p_registration_date,
        NULLIF(BTRIM(p_mobile), '')
    )
    RETURNING labour_id INTO v_new_id;

    RETURN v_new_id;
END;
$$;

CREATE FUNCTION public.fn_labour_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM labour
    WHERE labour_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_labour_get_all(p_search character varying) RETURNS TABLE(labour_id integer, labour_name character varying, registration_date date, mobile character varying)
    LANGUAGE sql
    AS $$
    SELECT
        l.labour_id,
        l.labour_name,
        l.registration_date,
        l.mobile
    FROM labour l
    WHERE COALESCE(p_search, '') = ''
       OR COALESCE(l.labour_name, '') ILIKE '%' || p_search || '%'
       OR COALESCE(l.mobile, '') ILIKE '%' || p_search || '%'
       OR COALESCE(l.registration_date::TEXT, '') ILIKE '%' || p_search || '%'
    ORDER BY l.labour_id DESC;
$$;

CREATE FUNCTION public.fn_labour_get_by_id(p_id integer) RETURNS TABLE(labour_id integer, labour_name character varying, registration_date date, mobile character varying)
    LANGUAGE sql
    AS $$
    SELECT
        l.labour_id,
        l.labour_name,
        l.registration_date,
        l.mobile
    FROM labour l
    WHERE l.labour_id = p_id;
$$;

CREATE FUNCTION public.fn_labour_update(p_id integer, p_labour_name character varying, p_registration_date date, p_mobile character varying, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM labour l
        WHERE l.labour_id = p_id
    ) THEN
        RETURN 0;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM labour l
        WHERE LOWER(l.labour_name) = LOWER(BTRIM(p_labour_name))
          AND l.labour_id <> p_id
    ) THEN
        RETURN -1;
    END IF;

    UPDATE labour
    SET
        labour_name = NULLIF(BTRIM(p_labour_name), ''),
        registration_date = p_registration_date,
        mobile = NULLIF(BTRIM(p_mobile), '')
    WHERE labour_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_payment_credit_create(p_supplier_id integer, p_credit_date date, p_amount numeric, p_remark text, p_employee_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
BEGIN
    INSERT INTO payment_credit (
        supplier_id,
        credit_date,
        amount,
        remark,
        employee_id
    )
    VALUES (
        p_supplier_id,
        p_credit_date,
        p_amount,
        NULLIF(BTRIM(p_remark), ''),
        p_employee_id
    )
    RETURNING credit_id INTO v_new_id;

    RETURN v_new_id;
END;
$$;

CREATE FUNCTION public.fn_payment_credit_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM payment_credit
    WHERE credit_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_payment_credit_get_all(p_search character varying) RETURNS TABLE(credit_id integer, supplier_id integer, credit_date date, amount numeric, remark text, employee_id integer)
    LANGUAGE sql
    AS $$
    SELECT
        pc.credit_id,
        pc.supplier_id,
        pc.credit_date,
        pc.amount,
        pc.remark,
        pc.employee_id
    FROM payment_credit pc
    WHERE COALESCE(p_search, '') = ''
       OR COALESCE(pc.remark, '') ILIKE '%' || p_search || '%'
       OR COALESCE(pc.credit_date::TEXT, '') ILIKE '%' || p_search || '%'
       OR COALESCE(pc.amount::TEXT, '') ILIKE '%' || p_search || '%'
       OR COALESCE(pc.supplier_id::TEXT, '') ILIKE '%' || p_search || '%'
       OR COALESCE(pc.employee_id::TEXT, '') ILIKE '%' || p_search || '%'
    ORDER BY pc.credit_id DESC;
$$;

CREATE FUNCTION public.fn_payment_credit_get_by_id(p_id integer) RETURNS TABLE(credit_id integer, supplier_id integer, credit_date date, amount numeric, remark text, employee_id integer)
    LANGUAGE sql
    AS $$
    SELECT
        pc.credit_id,
        pc.supplier_id,
        pc.credit_date,
        pc.amount,
        pc.remark,
        pc.employee_id
    FROM payment_credit pc
    WHERE pc.credit_id = p_id;
$$;

CREATE FUNCTION public.fn_payment_credit_update(p_id integer, p_supplier_id integer, p_credit_date date, p_amount numeric, p_remark text, p_employee_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE payment_credit
    SET
        supplier_id = p_supplier_id,
        credit_date = p_credit_date,
        amount = p_amount,
        remark = NULLIF(BTRIM(p_remark), ''),
        employee_id = p_employee_id
    WHERE credit_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_permission_get_all() RETURNS TABLE(permission_id integer, permission_key character varying, module character varying, action character varying)
    LANGUAGE sql
    AS $$
    SELECT
        p.permission_id,
        p.permission_key,
        p.module,
        p.action
    FROM public.permissions p
    ORDER BY p.module, p.permission_id;
$$;

CREATE FUNCTION public.fn_petty_cash_create(p_employee_id integer, p_credit numeric, p_debit numeric, p_remaining numeric, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_new_id INTEGER;
BEGIN
    INSERT INTO petty_cash (
        employee_id,
        credit,
        debit,
        remaining
    )
    VALUES (
        p_employee_id,
        p_credit,
        p_debit,
        p_remaining
    )
    RETURNING petty_cash_id INTO v_new_id;

    RETURN v_new_id;
END;
$$;

CREATE FUNCTION public.fn_petty_cash_delete(p_id integer, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM petty_cash
    WHERE petty_cash_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;

EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_petty_cash_get_all(p_search character varying) RETURNS TABLE(petty_cash_id integer, employee_id integer, credit numeric, debit numeric, remaining numeric)
    LANGUAGE sql
    AS $$
    SELECT
        pc.petty_cash_id,
        pc.employee_id,
        pc.credit,
        pc.debit,
        pc.remaining
    FROM petty_cash pc
    LEFT JOIN employees e
        ON e.employee_id = pc.employee_id
    WHERE COALESCE(p_search, '') = ''
       OR COALESCE(e.full_name, '') ILIKE '%' || p_search || '%'
       OR COALESCE(pc.employee_id::TEXT, '') ILIKE '%' || p_search || '%'
    ORDER BY pc.petty_cash_id DESC;
$$;

CREATE FUNCTION public.fn_petty_cash_get_by_id(p_id integer) RETURNS TABLE(petty_cash_id integer, employee_id integer, credit numeric, debit numeric, remaining numeric)
    LANGUAGE sql
    AS $$
    SELECT
        pc.petty_cash_id,
        pc.employee_id,
        pc.credit,
        pc.debit,
        pc.remaining
    FROM petty_cash pc
    WHERE pc.petty_cash_id = p_id;
$$;

CREATE FUNCTION public.fn_petty_cash_update(p_id integer, p_employee_id integer, p_credit numeric, p_debit numeric, p_remaining numeric, p_actor_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    UPDATE petty_cash
    SET
        employee_id = p_employee_id,
        credit = p_credit,
        debit = p_debit,
        remaining = p_remaining
    WHERE petty_cash_id = p_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_protect_system_admin() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.is_system_admin = TRUE THEN
            RAISE EXCEPTION
                'System Admin protection: primary admin cannot be deleted.';
        END IF;

        RETURN OLD;
    END IF;

    IF NEW.is_system_admin IS DISTINCT FROM OLD.is_system_admin THEN
        RAISE EXCEPTION
            'System Admin protection: is_system_admin cannot be changed.';
    END IF;

    RETURN NEW;
END;
$$;

CREATE FUNCTION public.fn_reset_password(p_token_hash character varying, p_new_hash character varying, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_user  int;
    v_login varchar;
BEGIN
    SELECT t.user_id INTO v_user
    FROM password_reset_tokens t
    WHERE t.token_hash = p_token_hash
      AND t.used_at IS NULL
      AND t.expires_at > now()
    FOR UPDATE;

    IF v_user IS NULL THEN
        RETURN 0;
    END IF;

    UPDATE users
    SET password_hash = p_new_hash,
        token_version = token_version + 1,
        must_change_password = false,
        failed_attempts = 0,
        locked_until = NULL
    WHERE user_id = v_user AND is_active
    RETURNING login_id INTO v_login;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    UPDATE password_reset_tokens SET used_at = now()
    WHERE user_id = v_user AND used_at IS NULL;

    PERFORM fn_audit_log_add(
        p_action := 'PASSWORD_RESET', p_user_id := v_user, p_user_name := v_login,
        p_module := 'auth', p_record_id := v_user, p_ip := p_ip, p_user_agent := p_user_agent);

    RETURN v_user;
END;
$$;

CREATE FUNCTION public.fn_reset_token_create(p_user_id integer, p_token_hash character varying, p_minutes integer DEFAULT 15, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id    int;
    v_login varchar;
BEGIN
    IF (SELECT count(*) FROM password_reset_tokens t
        WHERE t.user_id = p_user_id AND t.created_at > now() - interval '1 hour') >= 3 THEN
        RETURN -1;
    END IF;

    UPDATE password_reset_tokens SET used_at = now()
    WHERE user_id = p_user_id AND used_at IS NULL;

    INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
    VALUES (p_user_id, p_token_hash, now() + make_interval(mins => p_minutes))
    RETURNING token_id INTO v_id;

    SELECT u.login_id INTO v_login FROM users u WHERE u.user_id = p_user_id;

    PERFORM fn_audit_log_add(
        p_action := 'PASSWORD_RESET_REQUESTED', p_user_id := p_user_id, p_user_name := v_login,
        p_module := 'auth', p_record_id := p_user_id, p_ip := p_ip, p_user_agent := p_user_agent);

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_site_create(p_name character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id integer;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.sites
        WHERE LOWER(TRIM(site_name)) = LOWER(TRIM(p_name))
    ) THEN
        RETURN -1;
    END IF;

    INSERT INTO public.sites (site_name)
    VALUES (TRIM(p_name))
    RETURNING site_id INTO v_id;

    -- Audit Log
    PERFORM public.fn_audit_log_add(
        p_action      := 'CREATE',
        p_module      := 'sites',
        p_record_id   := v_id,
        p_record_name := TRIM(p_name),
        p_new_values  := jsonb_build_object(
            'siteId', v_id,
            'siteName', TRIM(p_name)
        )::text,
        p_status      := 'success',
        p_details     := 'Site created successfully'
    );

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_site_delete(p_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM sites WHERE site_id = p_id) THEN
        RETURN 0;
    END IF;

    DELETE FROM sites WHERE site_id = p_id;
    RETURN 1;
EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_site_get_all(p_search character varying) RETURNS TABLE(site_id integer, site_name character varying)
    LANGUAGE sql
    AS $$
    SELECT s.site_id, s.site_name
    FROM sites s
    WHERE COALESCE(p_search, '') = ''
       OR s.site_name ILIKE '%' || p_search || '%'
    ORDER BY s.site_id;
$$;

CREATE FUNCTION public.fn_site_get_by_id(p_id integer) RETURNS TABLE(site_id integer, site_name character varying)
    LANGUAGE sql
    AS $$
    SELECT s.site_id, s.site_name
    FROM sites s
    WHERE s.site_id = p_id;
$$;

CREATE FUNCTION public.fn_site_update(p_id integer, p_name character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.sites
        WHERE site_id = p_id
    ) THEN
        RETURN 0;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.sites
        WHERE LOWER(TRIM(site_name)) = LOWER(TRIM(p_name))
          AND site_id <> p_id
    ) THEN
        RETURN -1;
    END IF;

    UPDATE public.sites
    SET site_name = TRIM(p_name)
    WHERE site_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_supplier_create(p_name character varying, p_address character varying, p_contact_no character varying, p_gst_no character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id int;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM suppliers
        WHERE lower(supplier_name) = lower(p_name)
    ) THEN
        RETURN -1;
    END IF;

    INSERT INTO suppliers (
        supplier_name,
        supplier_address,
        supplier_contact_no,
        gst_no
    )
    VALUES (
        p_name,
        p_address,
        p_contact_no,
        p_gst_no
    )
    RETURNING supplier_id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_supplier_delete(p_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM suppliers WHERE supplier_id = p_id) THEN
        RETURN 0;
    END IF;

    DELETE FROM suppliers WHERE supplier_id = p_id;
    RETURN 1;
EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_supplier_get_all(p_search character varying) RETURNS TABLE(supplier_id integer, supplier_name character varying, supplier_address character varying, supplier_contact_no character varying, gst_no character varying)
    LANGUAGE sql
    AS $$
    SELECT
        s.supplier_id,
        s.supplier_name,
        s.supplier_address,
        s.supplier_contact_no,
        s.gst_no
    FROM suppliers s
    WHERE COALESCE(p_search, '') = ''
       OR s.supplier_name ILIKE '%' || p_search || '%'
       OR s.supplier_contact_no ILIKE '%' || p_search || '%'
       OR s.gst_no ILIKE '%' || p_search || '%'
    ORDER BY s.supplier_name;
$$;

CREATE FUNCTION public.fn_supplier_get_by_id(p_id integer) RETURNS TABLE(supplier_id integer, supplier_name character varying, supplier_address character varying, supplier_contact_no character varying, gst_no character varying)
    LANGUAGE sql
    AS $$
    SELECT
        s.supplier_id,
        s.supplier_name,
        s.supplier_address,
        s.supplier_contact_no,
        s.gst_no
    FROM suppliers s
    WHERE s.supplier_id = p_id;
$$;

CREATE FUNCTION public.fn_supplier_payment_create(p_supplier_id integer, p_payment_date date, p_amount numeric, p_firm_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id integer;
BEGIN
    INSERT INTO supplier_payments (
        supplier_id,
        payment_date,
        amount,
        firm_id
    )
    VALUES (
        p_supplier_id,
        p_payment_date,
        p_amount,
        p_firm_id
    )
    RETURNING payment_id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_supplier_payment_delete(p_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM supplier_payments
        WHERE payment_id = p_id
    ) THEN
        RETURN 0;
    END IF;

    DELETE FROM supplier_payments
    WHERE payment_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_supplier_payment_get_all(p_search text DEFAULT ''::text) RETURNS TABLE(payment_id integer, supplier_id integer, supplier_name character varying, payment_date date, amount numeric, firm_id integer, firm_name character varying)
    LANGUAGE sql
    AS $$
    SELECT
        sp.payment_id,
        sp.supplier_id,
        s.supplier_name,
        sp.payment_date,
        sp.amount,
        sp.firm_id,
        f.firm_name
    FROM supplier_payments sp
    LEFT JOIN suppliers s
        ON s.supplier_id = sp.supplier_id
    LEFT JOIN firms f
        ON f.firm_id = sp.firm_id
    WHERE
        COALESCE(p_search, '') = ''
        OR s.supplier_name ILIKE '%' || p_search || '%'
        OR f.firm_name ILIKE '%' || p_search || '%'
    ORDER BY sp.payment_date DESC, sp.payment_id DESC;
$$;

CREATE FUNCTION public.fn_supplier_payment_get_by_id(p_id integer) RETURNS TABLE(payment_id integer, supplier_id integer, supplier_name character varying, payment_date date, amount numeric, firm_id integer, firm_name character varying)
    LANGUAGE sql
    AS $$
    SELECT
        sp.payment_id,
        sp.supplier_id,
        s.supplier_name,
        sp.payment_date,
        sp.amount,
        sp.firm_id,
        f.firm_name
    FROM supplier_payments sp
    LEFT JOIN suppliers s
        ON s.supplier_id = sp.supplier_id
    LEFT JOIN firms f
        ON f.firm_id = sp.firm_id
    WHERE sp.payment_id = p_id;
$$;

CREATE FUNCTION public.fn_supplier_payment_update(p_id integer, p_supplier_id integer, p_payment_date date, p_amount numeric, p_firm_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM supplier_payments
        WHERE payment_id = p_id
    ) THEN
        RETURN 0;
    END IF;

    UPDATE supplier_payments
    SET
        supplier_id = p_supplier_id,
        payment_date = p_payment_date,
        amount = p_amount,
        firm_id = p_firm_id
    WHERE payment_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_supplier_update(p_id integer, p_name character varying, p_address character varying, p_contact_no character varying, p_gst_no character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM suppliers
        WHERE supplier_id = p_id
    ) THEN
        RETURN 0;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM suppliers
        WHERE lower(supplier_name) = lower(p_name)
          AND supplier_id <> p_id
    ) THEN
        RETURN -1;
    END IF;

    UPDATE suppliers
    SET supplier_name = p_name,
        supplier_address = p_address,
        supplier_contact_no = p_contact_no,
        gst_no = p_gst_no
    WHERE supplier_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_user_admin_reset(p_user_id integer, p_temp_hash character varying, p_actor_id integer DEFAULT NULL::integer, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_login varchar;
    v_actor varchar;
BEGIN
    UPDATE users
    SET password_hash = p_temp_hash,
        must_change_password = true,
        token_version = token_version + 1,
        failed_attempts = 0,
        locked_until = NULL
    WHERE user_id = p_user_id
    RETURNING login_id INTO v_login;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    SELECT u.login_id INTO v_actor FROM users u WHERE u.user_id = p_actor_id;

    PERFORM fn_audit_log_add(
        p_action := 'ADMIN_PASSWORD_RESET', p_user_id := p_actor_id, p_user_name := v_actor,
        p_module := 'user', p_record_id := p_user_id, p_record_name := v_login,
        p_ip := p_ip, p_user_agent := p_user_agent);

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_user_admin_reset_password(p_user_id integer, p_new_hash character varying, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_version int;
    v_login varchar;
BEGIN
    UPDATE users
    SET password_hash = p_new_hash,
        token_version = token_version + 1,
        must_change_password = true,
        failed_attempts = 0,
        locked_until = NULL
    WHERE user_id = p_user_id
      AND is_active = true
    RETURNING token_version, login_id
    INTO v_version, v_login;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    PERFORM fn_audit_log_add(
        p_action := 'ADMIN_PASSWORD_RESET',
        p_user_id := p_user_id,
        p_user_name := v_login,
        p_module := 'auth',
        p_record_id := p_user_id,
        p_ip := p_ip,
        p_user_agent := p_user_agent
    );

    RETURN v_version;
END;
$$;

CREATE FUNCTION public.fn_user_change_password(p_user_id integer, p_new_hash character varying, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_version int;
    v_login   varchar;
BEGIN
    UPDATE users
    SET password_hash = p_new_hash,
        token_version = token_version + 1,
        must_change_password = false,
        failed_attempts = 0,
        locked_until = NULL
    WHERE user_id = p_user_id
    RETURNING token_version, login_id INTO v_version, v_login;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    PERFORM fn_audit_log_add(
        p_action := 'PASSWORD_CHANGED', p_user_id := p_user_id, p_user_name := v_login,
        p_module := 'auth', p_record_id := p_user_id, p_ip := p_ip, p_user_agent := p_user_agent);

    RETURN v_version;
END;
$$;

CREATE FUNCTION public.fn_user_count() RETURNS integer
    LANGUAGE sql
    AS $$
    SELECT count(*)::int FROM users;
$$;

CREATE FUNCTION public.fn_user_create(p_login_id character varying, p_email character varying, p_full_name character varying, p_password_hash character varying, p_employee_id integer DEFAULT NULL::integer, p_must_change boolean DEFAULT true, p_actor_id integer DEFAULT NULL::integer, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id integer;
    v_actor varchar;
    v_full_name varchar;
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.users
        WHERE lower(login_id) = lower(p_login_id)
    ) THEN
        RETURN -1;
    END IF;

    IF p_email IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.users
        WHERE lower(email) = lower(p_email)
    ) THEN
        RETURN -2;
    END IF;

    IF p_employee_id IS NOT NULL THEN
        SELECT full_name
        INTO v_full_name
        FROM public.employees
        WHERE employee_id = p_employee_id;

        IF NOT FOUND THEN
            RETURN -4;
        END IF;

        IF EXISTS (
            SELECT 1 FROM public.users
            WHERE employee_id = p_employee_id
        ) THEN
            RETURN -6;
        END IF;
    ELSE
        v_full_name := p_full_name;
    END IF;

    IF v_full_name IS NULL OR trim(v_full_name) = '' THEN
        RETURN -5;
    END IF;

    INSERT INTO public.users (
        login_id,
        email,
        full_name,
        password_hash,
        employee_id,
        must_change_password,
        is_system_admin
    )
    VALUES (
        p_login_id,
        NULLIF(trim(p_email), ''),
        v_full_name,
        p_password_hash,
        p_employee_id,
        p_must_change,
        false
    )
    RETURNING user_id INTO v_id;

    SELECT login_id
    INTO v_actor
    FROM public.users
    WHERE user_id = p_actor_id;

    PERFORM public.fn_audit_log_add(
        p_action := 'USER_CREATED',
        p_user_id := p_actor_id,
        p_user_name := v_actor,
        p_module := 'user',
        p_record_id := v_id,
        p_record_name := p_login_id,
        p_ip := p_ip,
        p_user_agent := p_user_agent
    );

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_user_get_by_email(p_email character varying) RETURNS TABLE(user_id integer, login_id character varying, email character varying, full_name character varying, password_hash character varying, employee_id integer, is_active boolean, failed_attempts integer, locked_until timestamp with time zone, token_version integer, must_change_password boolean)
    LANGUAGE sql
    AS $$
    SELECT
        u.user_id,
        u.login_id,
        u.email,
        u.full_name,
        u.password_hash,
        u.employee_id,
        u.is_active,
        u.failed_attempts,
        u.locked_until,
        u.token_version,
        u.must_change_password
    FROM public.users u
    WHERE lower(u.email) = lower(p_email);
$$;

CREATE FUNCTION public.fn_user_get_by_id(p_id integer) RETURNS TABLE(user_id integer, login_id character varying, email character varying, full_name character varying, password_hash character varying, employee_id integer, is_active boolean, failed_attempts integer, locked_until timestamp with time zone, token_version integer, must_change_password boolean)
    LANGUAGE sql
    AS $$
    SELECT
        u.user_id,
        u.login_id,
        u.email,
        u.full_name,
        u.password_hash,
        u.employee_id,
        u.is_active,
        u.failed_attempts,
        u.locked_until,
        u.token_version,
        u.must_change_password
    FROM public.users u
    WHERE u.user_id = p_id;
$$;

CREATE FUNCTION public.fn_user_get_by_login(p_login_id character varying) RETURNS TABLE(user_id integer, login_id character varying, email character varying, full_name character varying, password_hash character varying, employee_id integer, is_active boolean, failed_attempts integer, locked_until timestamp with time zone, token_version integer, must_change_password boolean)
    LANGUAGE sql
    AS $$
    SELECT
        u.user_id,
        u.login_id,
        u.email,
        u.full_name,
        u.password_hash,
        u.employee_id,
        u.is_active,
        u.failed_attempts,
        u.locked_until,
        u.token_version,
        u.must_change_password
    FROM public.users u
    WHERE lower(u.login_id) = lower(p_login_id);
$$;

CREATE FUNCTION public.fn_user_login_failed(p_login_id character varying, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id       int;
    v_attempts int;
BEGIN
    UPDATE users
    SET failed_attempts = failed_attempts + 1
    WHERE lower(login_id) = lower(p_login_id)
      AND (locked_until IS NULL OR locked_until <= now())
    RETURNING user_id, failed_attempts INTO v_id, v_attempts;

    IF v_id IS NULL THEN
        SELECT u.user_id INTO v_id FROM users u WHERE lower(u.login_id) = lower(p_login_id);

        PERFORM fn_audit_log_add(
            p_action := 'LOGIN_FAILED', p_user_id := v_id, p_user_name := p_login_id,
            p_module := 'auth', p_ip := p_ip, p_user_agent := p_user_agent, p_status := 'failed',
            p_details := CASE WHEN v_id IS NULL THEN 'Unknown login id' ELSE 'Account is locked' END);

        IF v_id IS NULL THEN RETURN 0; END IF;
        RETURN -1;
    END IF;

    IF v_attempts >= 5 THEN
        UPDATE users
        SET locked_until = now() + interval '15 minutes', failed_attempts = 0
        WHERE user_id = v_id;

        PERFORM fn_audit_log_add(
            p_action := 'LOGIN_FAILED', p_user_id := v_id, p_user_name := p_login_id,
            p_module := 'auth', p_ip := p_ip, p_user_agent := p_user_agent, p_status := 'failed',
            p_details := 'Too many wrong attempts, account locked for 15 minutes');
        RETURN -1;
    END IF;

    PERFORM fn_audit_log_add(
        p_action := 'LOGIN_FAILED', p_user_id := v_id, p_user_name := p_login_id,
        p_module := 'auth', p_ip := p_ip, p_user_agent := p_user_agent, p_status := 'failed',
        p_details := 'Wrong password, attempt ' || v_attempts);

    RETURN v_attempts;
END;
$$;

CREATE FUNCTION public.fn_user_login_success(p_user_id integer, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_login varchar;
BEGIN
    UPDATE users
    SET failed_attempts = 0, locked_until = NULL, last_login_at = now()
    WHERE user_id = p_user_id
    RETURNING login_id INTO v_login;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    PERFORM fn_audit_log_add(
        p_action := 'LOGIN', p_user_id := p_user_id, p_user_name := v_login,
        p_module := 'auth', p_ip := p_ip, p_user_agent := p_user_agent);

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_user_permission_set(p_user_id integer, p_permission_id integer, p_is_allowed boolean) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Lock target user row
    PERFORM 1
    FROM public.users
    WHERE user_id = p_user_id
    FOR UPDATE;

    -- Validate active user
    IF NOT EXISTS (
        SELECT 1
        FROM public.users
        WHERE user_id = p_user_id
          AND is_active = true
    ) THEN
        RETURN 0;
    END IF;

    -- Protect System Admin account
    IF EXISTS (
        SELECT 1
        FROM public.users
        WHERE user_id = p_user_id
          AND is_system_admin = true
    ) THEN
        RETURN -6;
    END IF;

    -- Validate permission
    IF NOT EXISTS (
        SELECT 1
        FROM public.permissions
        WHERE permission_id = p_permission_id
    ) THEN
        RETURN -2;
    END IF;

    -- NULL is not allowed
    IF p_is_allowed IS NULL THEN
        RETURN -3;
    END IF;

    -- Insert or update individual permission
    INSERT INTO public.user_permissions (
        user_id,
        permission_id,
        is_allowed
    )
    VALUES (
        p_user_id,
        p_permission_id,
        p_is_allowed
    )
    ON CONFLICT (user_id, permission_id)
    DO UPDATE SET is_allowed = EXCLUDED.is_allowed;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.fn_user_permissions_get(p_user_id integer) RETURNS TABLE(permission_key character varying)
    LANGUAGE sql
    AS $$
    SELECT p.permission_key
    FROM public.user_permissions up
    JOIN public.permissions p
        ON p.permission_id = up.permission_id
    JOIN public.users u
        ON u.user_id = up.user_id
    WHERE up.user_id = p_user_id
      AND up.is_allowed = true
      AND u.is_active = true;
$$;

CREATE FUNCTION public.fn_user_permissions_get_all(p_user_id integer) RETURNS TABLE(permission_id integer, permission_key character varying, module character varying, action character varying, role_allowed boolean, user_override boolean, effective_allowed boolean)
    LANGUAGE sql
    AS $$

    SELECT
        p.permission_id,
        p.permission_key,
        p.module,
        p.action,

        false AS role_allowed,

        up.is_allowed AS user_override,

        COALESCE(up.is_allowed, false) AS effective_allowed

    FROM public.users u

    CROSS JOIN public.permissions p

    LEFT JOIN public.user_permissions up
        ON up.user_id = u.user_id
        AND up.permission_id = p.permission_id

    WHERE u.user_id = p_user_id
      AND u.is_active = true

    ORDER BY p.module, p.action;

$$;

CREATE FUNCTION public.fn_user_register_first(p_login_id character varying, p_email character varying, p_full_name character varying, p_password_hash character varying, p_ip character varying DEFAULT NULL::character varying, p_user_agent character varying DEFAULT NULL::character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id integer;
BEGIN
    PERFORM pg_advisory_xact_lock(7001001);

    -- Registration sirf first user ke liye allowed
    IF EXISTS (
        SELECT 1 FROM public.users
    ) THEN
        RETURN -5;
    END IF;

    INSERT INTO public.users (
        login_id,
        email,
        full_name,
        password_hash,
        is_system_admin,
        must_change_password
    )
    VALUES (
        p_login_id,
        p_email,
        p_full_name,
        p_password_hash,
        true,
        false
    )
    RETURNING user_id INTO v_id;

    PERFORM public.fn_audit_log_add(
        p_action := 'REGISTER_FIRST_ADMIN',
        p_user_id := v_id,
        p_user_name := p_login_id,
        p_module := 'auth',
        p_record_id := v_id,
        p_record_name := p_full_name,
        p_ip := p_ip,
        p_user_agent := p_user_agent,
        p_details := 'First System Admin registered'
    );

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_user_session_check(p_user_id integer, p_token_version integer) RETURNS integer
    LANGUAGE sql
    AS $$
    SELECT CASE WHEN EXISTS (
        SELECT 1 FROM users u
        WHERE u.user_id = p_user_id AND u.is_active AND u.token_version = p_token_version
    ) THEN 1 ELSE 0 END;
$$;

CREATE FUNCTION public.fn_work_type_create(p_name character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id integer;
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.work_types
        WHERE LOWER(TRIM(work_type_name)) = LOWER(TRIM(p_name))
    ) THEN
        RETURN -1;
    END IF;

    INSERT INTO public.work_types (work_type_name)
    VALUES (TRIM(p_name))
    RETURNING work_type_id INTO v_id;

    RETURN v_id;
END;
$$;

CREATE FUNCTION public.fn_work_type_delete(p_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM work_types WHERE work_type_id = p_id) THEN
        RETURN 0;
    END IF;

    DELETE FROM work_types WHERE work_type_id = p_id;
    RETURN 1;
EXCEPTION
    WHEN foreign_key_violation THEN
        RETURN -2;
END;
$$;

CREATE FUNCTION public.fn_work_type_get_all(p_search character varying) RETURNS TABLE(work_type_id integer, work_type_name character varying)
    LANGUAGE sql
    AS $$
    SELECT wt.work_type_id, wt.work_type_name
    FROM work_types wt
    WHERE COALESCE(p_search, '') = ''
       OR wt.work_type_name ILIKE '%' || p_search || '%'
    ORDER BY wt.work_type_id;
$$;

CREATE FUNCTION public.fn_work_type_get_by_id(p_id integer) RETURNS TABLE(work_type_id integer, work_type_name character varying)
    LANGUAGE sql
    AS $$
    SELECT w.work_type_id, w.work_type_name
    FROM work_types w
    WHERE w.work_type_id = p_id;
$$;

CREATE FUNCTION public.fn_work_type_update(p_id integer, p_name character varying) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM public.work_types
        WHERE work_type_id = p_id
    ) THEN
        RETURN 0;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.work_types
        WHERE LOWER(TRIM(work_type_name)) = LOWER(TRIM(p_name))
          AND work_type_id <> p_id
    ) THEN
        RETURN -1;
    END IF;

    UPDATE public.work_types
    SET work_type_name = TRIM(p_name)
    WHERE work_type_id = p_id;

    RETURN 1;
END;
$$;

CREATE FUNCTION public.trg_audit_logs_block() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append-only';
END;
$$;

CREATE TABLE public.audit_logs (
    log_id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id integer,
    user_name character varying(150),
    action character varying(40) NOT NULL,
    module character varying(50),
    record_id integer,
    record_name character varying(200),
    old_values jsonb,
    new_values jsonb,
    ip_address character varying(60),
    user_agent character varying(300),
    status character varying(10) DEFAULT 'success'::character varying NOT NULL,
    details character varying(500)
);

CREATE SEQUENCE public.audit_logs_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.audit_logs_log_id_seq OWNED BY public.audit_logs.log_id;

CREATE TABLE public.employee_attendance (
    attendance_id integer NOT NULL,
    employee_id integer,
    attendance_date date,
    status character varying(10)
);

CREATE SEQUENCE public.employee_attendance_attendance_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.employee_attendance_attendance_id_seq OWNED BY public.employee_attendance.attendance_id;

CREATE SEQUENCE public.employee_emp_code_seq
    START WITH 201
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

CREATE TABLE public.employees (
    employee_id integer NOT NULL,
    emp_code character varying(20),
    full_name character varying(100),
    contact_no character varying(10),
    joining_date date,
    bank_account_no character varying(20),
    ifsc_code character varying(11),
    passbook_file_url text,
    address character varying(300),
    photo_file_url text,
    is_active boolean DEFAULT true NOT NULL
);

CREATE SEQUENCE public.employees_employee_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.employees_employee_id_seq OWNED BY public.employees.employee_id;

CREATE TABLE public.expense_categories (
    category_id integer NOT NULL,
    category_name character varying(50)
);

CREATE SEQUENCE public.expense_categories_category_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.expense_categories_category_id_seq OWNED BY public.expense_categories.category_id;

CREATE TABLE public.expenses (
    expense_id integer NOT NULL,
    expense_date date,
    site_id integer,
    category_id integer,
    labour_id integer,
    amount numeric(12,2),
    remark text,
    paid_by_employee_id integer
);

CREATE SEQUENCE public.expenses_expense_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.expenses_expense_id_seq OWNED BY public.expenses.expense_id;

CREATE TABLE public.firms (
    firm_id integer NOT NULL,
    firm_name character varying(100),
    firm_address character varying(200),
    firm_contact_no character varying(13),
    gst_no character varying(15)
);

CREATE SEQUENCE public.firms_firm_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.firms_firm_id_seq OWNED BY public.firms.firm_id;

CREATE TABLE public.labour (
    labour_id integer NOT NULL,
    labour_name character varying(50),
    registration_date date,
    mobile character varying(13)
);

CREATE TABLE public.labour_bill_items (
    item_id integer NOT NULL,
    bill_id integer,
    work_type_id integer,
    quantity numeric(10,2),
    rate numeric(10,2),
    amount numeric(12,2),
    item_bill_photo_url character varying(1000)
);

CREATE SEQUENCE public.labour_bill_items_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.labour_bill_items_item_id_seq OWNED BY public.labour_bill_items.item_id;

CREATE TABLE public.labour_bills (
    bill_id integer NOT NULL,
    bill_date date,
    site_id integer,
    labour_id integer,
    remark text,
    bill_photo_url text
);

CREATE SEQUENCE public.labour_bills_bill_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.labour_bills_bill_id_seq OWNED BY public.labour_bills.bill_id;

CREATE SEQUENCE public.labour_labour_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.labour_labour_id_seq OWNED BY public.labour.labour_id;

CREATE TABLE public.p_role_id (
    role_id integer
);

CREATE TABLE public.password_reset_tokens (
    token_id integer NOT NULL,
    user_id integer NOT NULL,
    token_hash character varying(100) NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE SEQUENCE public.password_reset_tokens_token_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.password_reset_tokens_token_id_seq OWNED BY public.password_reset_tokens.token_id;

CREATE TABLE public.payment_credit (
    credit_id integer NOT NULL,
    supplier_id integer,
    credit_date date,
    amount numeric(15,2),
    remark text,
    employee_id integer
);

CREATE SEQUENCE public.payment_credit_credit_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.payment_credit_credit_id_seq OWNED BY public.payment_credit.credit_id;

CREATE TABLE public.permissions (
    permission_id integer NOT NULL,
    permission_key character varying(60) NOT NULL,
    module character varying(50) NOT NULL,
    action character varying(20) NOT NULL,
    CONSTRAINT permissions_action_chk CHECK (((action)::text = ANY ((ARRAY['view'::character varying, 'create'::character varying, 'update'::character varying, 'delete'::character varying, 'restore'::character varying])::text[])))
);

CREATE SEQUENCE public.permissions_permission_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.permissions_permission_id_seq OWNED BY public.permissions.permission_id;

CREATE TABLE public.petty_cash (
    petty_cash_id integer NOT NULL,
    employee_id integer,
    credit numeric(12,2),
    debit numeric(12,2),
    remaining numeric(12,2)
);

CREATE SEQUENCE public.petty_cash_petty_cash_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.petty_cash_petty_cash_id_seq OWNED BY public.petty_cash.petty_cash_id;

CREATE TABLE public.sites (
    site_id integer NOT NULL,
    site_name character varying(100)
);

CREATE SEQUENCE public.sites_site_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.sites_site_id_seq OWNED BY public.sites.site_id;

CREATE TABLE public.supplier_payments (
    payment_id integer NOT NULL,
    supplier_id integer,
    payment_date date,
    amount numeric(12,2),
    firm_id integer
);

CREATE SEQUENCE public.supplier_payments_payment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.supplier_payments_payment_id_seq OWNED BY public.supplier_payments.payment_id;

CREATE TABLE public.suppliers (
    supplier_id integer NOT NULL,
    supplier_name character varying(50),
    supplier_address character varying(200),
    supplier_contact_no character varying(13),
    gst_no character varying(15)
);

CREATE SEQUENCE public.suppliers_supplier_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.suppliers_supplier_id_seq OWNED BY public.suppliers.supplier_id;

CREATE TABLE public.user_permissions (
    user_id integer NOT NULL,
    permission_id integer NOT NULL,
    is_allowed boolean NOT NULL
);

CREATE TABLE public.users (
    user_id integer NOT NULL,
    login_id character varying(50) NOT NULL,
    email character varying(100),
    full_name character varying(100) NOT NULL,
    password_hash character varying(100) NOT NULL,
    employee_id integer,
    is_active boolean DEFAULT true NOT NULL,
    failed_attempts integer DEFAULT 0 NOT NULL,
    locked_until timestamp with time zone,
    token_version integer DEFAULT 0 NOT NULL,
    must_change_password boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    last_login_at timestamp with time zone,
    is_system_admin boolean DEFAULT false NOT NULL
);

CREATE SEQUENCE public.users_user_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.users_user_id_seq OWNED BY public.users.user_id;

CREATE TABLE public.v_role_id (
    role_id integer
);

CREATE TABLE public.work_types (
    work_type_id integer NOT NULL,
    work_type_name character varying(100)
);

CREATE SEQUENCE public.work_types_work_type_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.work_types_work_type_id_seq OWNED BY public.work_types.work_type_id;

ALTER TABLE ONLY public.audit_logs ALTER COLUMN log_id SET DEFAULT nextval('public.audit_logs_log_id_seq'::regclass);

ALTER TABLE ONLY public.employee_attendance ALTER COLUMN attendance_id SET DEFAULT nextval('public.employee_attendance_attendance_id_seq'::regclass);

ALTER TABLE ONLY public.employees ALTER COLUMN employee_id SET DEFAULT nextval('public.employees_employee_id_seq'::regclass);

ALTER TABLE ONLY public.expense_categories ALTER COLUMN category_id SET DEFAULT nextval('public.expense_categories_category_id_seq'::regclass);

ALTER TABLE ONLY public.expenses ALTER COLUMN expense_id SET DEFAULT nextval('public.expenses_expense_id_seq'::regclass);

ALTER TABLE ONLY public.firms ALTER COLUMN firm_id SET DEFAULT nextval('public.firms_firm_id_seq'::regclass);

ALTER TABLE ONLY public.labour ALTER COLUMN labour_id SET DEFAULT nextval('public.labour_labour_id_seq'::regclass);

ALTER TABLE ONLY public.labour_bill_items ALTER COLUMN item_id SET DEFAULT nextval('public.labour_bill_items_item_id_seq'::regclass);

ALTER TABLE ONLY public.labour_bills ALTER COLUMN bill_id SET DEFAULT nextval('public.labour_bills_bill_id_seq'::regclass);

ALTER TABLE ONLY public.password_reset_tokens ALTER COLUMN token_id SET DEFAULT nextval('public.password_reset_tokens_token_id_seq'::regclass);

ALTER TABLE ONLY public.payment_credit ALTER COLUMN credit_id SET DEFAULT nextval('public.payment_credit_credit_id_seq'::regclass);

ALTER TABLE ONLY public.permissions ALTER COLUMN permission_id SET DEFAULT nextval('public.permissions_permission_id_seq'::regclass);

ALTER TABLE ONLY public.petty_cash ALTER COLUMN petty_cash_id SET DEFAULT nextval('public.petty_cash_petty_cash_id_seq'::regclass);

ALTER TABLE ONLY public.sites ALTER COLUMN site_id SET DEFAULT nextval('public.sites_site_id_seq'::regclass);

ALTER TABLE ONLY public.supplier_payments ALTER COLUMN payment_id SET DEFAULT nextval('public.supplier_payments_payment_id_seq'::regclass);

ALTER TABLE ONLY public.suppliers ALTER COLUMN supplier_id SET DEFAULT nextval('public.suppliers_supplier_id_seq'::regclass);

ALTER TABLE ONLY public.users ALTER COLUMN user_id SET DEFAULT nextval('public.users_user_id_seq'::regclass);

ALTER TABLE ONLY public.work_types ALTER COLUMN work_type_id SET DEFAULT nextval('public.work_types_work_type_id_seq'::regclass);

INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('1', 'supplier.view', 'supplier', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('2', 'supplier.create', 'supplier', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('3', 'supplier.update', 'supplier', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('4', 'supplier.delete', 'supplier', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('5', 'firm.view', 'firm', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('6', 'firm.create', 'firm', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('7', 'firm.update', 'firm', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('8', 'firm.delete', 'firm', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('9', 'site.view', 'site', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('10', 'site.create', 'site', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('11', 'site.update', 'site', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('12', 'site.delete', 'site', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('13', 'expense_category.view', 'expense_category', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('14', 'expense_category.create', 'expense_category', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('15', 'expense_category.update', 'expense_category', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('16', 'expense_category.delete', 'expense_category', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('17', 'work_type.view', 'work_type', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('18', 'work_type.create', 'work_type', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('19', 'work_type.update', 'work_type', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('20', 'work_type.delete', 'work_type', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('21', 'employee.view', 'employee', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('22', 'employee.create', 'employee', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('23', 'employee.update', 'employee', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('24', 'employee.delete', 'employee', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('25', 'attendance.view', 'attendance', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('26', 'attendance.create', 'attendance', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('27', 'attendance.update', 'attendance', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('28', 'attendance.delete', 'attendance', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('29', 'labour.view', 'labour', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('30', 'labour.create', 'labour', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('31', 'labour.update', 'labour', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('32', 'labour.delete', 'labour', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('33', 'labour_bill.view', 'labour_bill', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('34', 'labour_bill.create', 'labour_bill', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('35', 'labour_bill.update', 'labour_bill', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('36', 'labour_bill.delete', 'labour_bill', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('37', 'expense.view', 'expense', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('38', 'expense.create', 'expense', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('39', 'expense.update', 'expense', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('40', 'expense.delete', 'expense', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('41', 'petty_cash.view', 'petty_cash', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('42', 'petty_cash.create', 'petty_cash', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('43', 'petty_cash.update', 'petty_cash', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('44', 'petty_cash.delete', 'petty_cash', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('45', 'payment_credit.view', 'payment_credit', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('46', 'payment_credit.create', 'payment_credit', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('47', 'payment_credit.update', 'payment_credit', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('48', 'payment_credit.delete', 'payment_credit', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('49', 'supplier_payment.view', 'supplier_payment', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('50', 'supplier_payment.create', 'supplier_payment', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('51', 'supplier_payment.update', 'supplier_payment', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('52', 'supplier_payment.delete', 'supplier_payment', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('53', 'role.view', 'role', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('54', 'role.create', 'role', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('55', 'role.update', 'role', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('56', 'role.delete', 'role', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('57', 'user.view', 'user', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('58', 'user.create', 'user', 'create');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('59', 'user.update', 'user', 'update');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('60', 'user.delete', 'user', 'delete');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('61', 'audit.view', 'audit', 'view');
INSERT INTO public.permissions (permission_id, permission_key, module, action) OVERRIDING SYSTEM VALUE VALUES ('124', 'audit.restore', 'audit', 'restore');
ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (log_id);

ALTER TABLE ONLY public.employee_attendance
    ADD CONSTRAINT employee_attendance_pkey PRIMARY KEY (attendance_id);

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_emp_code_key UNIQUE (emp_code);

ALTER TABLE ONLY public.employees
    ADD CONSTRAINT employees_pkey PRIMARY KEY (employee_id);

ALTER TABLE ONLY public.expense_categories
    ADD CONSTRAINT expense_categories_category_name_key UNIQUE (category_name);

ALTER TABLE ONLY public.expense_categories
    ADD CONSTRAINT expense_categories_pkey PRIMARY KEY (category_id);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (expense_id);

ALTER TABLE ONLY public.firms
    ADD CONSTRAINT firms_firm_name_key UNIQUE (firm_name);

ALTER TABLE ONLY public.firms
    ADD CONSTRAINT firms_pkey PRIMARY KEY (firm_id);

ALTER TABLE ONLY public.labour_bill_items
    ADD CONSTRAINT labour_bill_items_pkey PRIMARY KEY (item_id);

ALTER TABLE ONLY public.labour_bills
    ADD CONSTRAINT labour_bills_pkey PRIMARY KEY (bill_id);

ALTER TABLE ONLY public.labour
    ADD CONSTRAINT labour_pkey PRIMARY KEY (labour_id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_pkey PRIMARY KEY (token_id);

ALTER TABLE ONLY public.payment_credit
    ADD CONSTRAINT payment_credit_pkey PRIMARY KEY (credit_id);

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_permission_key_key UNIQUE (permission_key);

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (permission_id);

ALTER TABLE ONLY public.petty_cash
    ADD CONSTRAINT petty_cash_pkey PRIMARY KEY (petty_cash_id);

ALTER TABLE ONLY public.sites
    ADD CONSTRAINT sites_pkey PRIMARY KEY (site_id);

ALTER TABLE ONLY public.sites
    ADD CONSTRAINT sites_site_name_key UNIQUE (site_name);

ALTER TABLE ONLY public.supplier_payments
    ADD CONSTRAINT supplier_payments_pkey PRIMARY KEY (payment_id);

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_pkey PRIMARY KEY (supplier_id);

ALTER TABLE ONLY public.suppliers
    ADD CONSTRAINT suppliers_supplier_name_key UNIQUE (supplier_name);

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_pkey PRIMARY KEY (user_id, permission_id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_employee_id_key UNIQUE (employee_id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.work_types
    ADD CONSTRAINT work_types_pkey PRIMARY KEY (work_type_id);

ALTER TABLE ONLY public.work_types
    ADD CONSTRAINT work_types_work_type_name_key UNIQUE (work_type_name);

CREATE INDEX audit_logs_created_idx ON public.audit_logs USING btree (created_at DESC);

CREATE INDEX audit_logs_module_idx ON public.audit_logs USING btree (module, created_at DESC);

CREATE INDEX audit_logs_user_idx ON public.audit_logs USING btree (user_id, created_at DESC);

CREATE UNIQUE INDEX firms_gst_no_uq ON public.firms USING btree (upper((gst_no)::text)) WHERE (gst_no IS NOT NULL);

CREATE UNIQUE INDEX password_reset_tokens_hash_uidx ON public.password_reset_tokens USING btree (token_hash);

CREATE INDEX password_reset_tokens_user_idx ON public.password_reset_tokens USING btree (user_id);

CREATE UNIQUE INDEX users_email_uq ON public.users USING btree (lower((email)::text));

CREATE UNIQUE INDEX users_login_id_uq ON public.users USING btree (lower((login_id)::text));

CREATE TRIGGER audit_logs_no_change BEFORE DELETE OR UPDATE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.trg_audit_logs_block();

CREATE TRIGGER trg_protect_system_admin BEFORE DELETE OR UPDATE OF is_system_admin ON public.users FOR EACH ROW EXECUTE FUNCTION public.fn_protect_system_admin();

ALTER TABLE ONLY public.employee_attendance
    ADD CONSTRAINT employee_attendance_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(employee_id);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.expense_categories(category_id);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_labour_id_fkey FOREIGN KEY (labour_id) REFERENCES public.labour(labour_id);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_paid_by_employee_id_fkey FOREIGN KEY (paid_by_employee_id) REFERENCES public.employees(employee_id);

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.sites(site_id);

ALTER TABLE ONLY public.labour_bill_items
    ADD CONSTRAINT labour_bill_items_bill_id_fkey FOREIGN KEY (bill_id) REFERENCES public.labour_bills(bill_id);

ALTER TABLE ONLY public.labour_bill_items
    ADD CONSTRAINT labour_bill_items_work_type_id_fkey FOREIGN KEY (work_type_id) REFERENCES public.work_types(work_type_id);

ALTER TABLE ONLY public.labour_bills
    ADD CONSTRAINT labour_bills_labour_id_fkey FOREIGN KEY (labour_id) REFERENCES public.labour(labour_id);

ALTER TABLE ONLY public.labour_bills
    ADD CONSTRAINT labour_bills_site_id_fkey FOREIGN KEY (site_id) REFERENCES public.sites(site_id);

ALTER TABLE ONLY public.password_reset_tokens
    ADD CONSTRAINT password_reset_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payment_credit
    ADD CONSTRAINT payment_credit_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(employee_id);

ALTER TABLE ONLY public.payment_credit
    ADD CONSTRAINT payment_credit_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(supplier_id);

ALTER TABLE ONLY public.petty_cash
    ADD CONSTRAINT petty_cash_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(employee_id);

ALTER TABLE ONLY public.supplier_payments
    ADD CONSTRAINT supplier_payments_firm_id_fkey FOREIGN KEY (firm_id) REFERENCES public.firms(firm_id);

ALTER TABLE ONLY public.supplier_payments
    ADD CONSTRAINT supplier_payments_supplier_id_fkey FOREIGN KEY (supplier_id) REFERENCES public.suppliers(supplier_id);

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(permission_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.user_permissions
    ADD CONSTRAINT user_permissions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.employees(employee_id) ON DELETE SET NULL;

SELECT setval(pg_get_serial_sequence('public.permissions','permission_id'), (SELECT max(permission_id) FROM public.permissions)) WHERE pg_get_serial_sequence('public.permissions','permission_id') IS NOT NULL;