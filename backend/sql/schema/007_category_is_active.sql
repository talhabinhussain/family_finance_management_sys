ALTER TABLE category
ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE UNIQUE INDEX uq_category_name_type_ci ON category (lower(btrim(category_name)), category_type);

-- Rule: new expenses may only use an active category (historical rows keep inactive names).
CREATE FUNCTION enforce_expense_category_active() RETURNS trigger AS $$
DECLARE
    active BOOLEAN;
BEGIN
    SELECT is_active INTO active FROM category WHERE category_id = NEW.category_id;
    IF active IS DISTINCT FROM TRUE THEN
        RAISE EXCEPTION 'expense requires an active category'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_expense_category_active BEFORE INSERT ON expense
    FOR EACH ROW EXECUTE FUNCTION enforce_expense_category_active();
