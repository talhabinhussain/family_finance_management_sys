INSERT INTO household (household_id, name)
VALUES (1, 'Khan Household')
ON CONFLICT (household_id) DO NOTHING;

SELECT setval(
    pg_get_serial_sequence('household', 'household_id'),
    GREATEST(COALESCE((SELECT MAX(household_id) FROM household), 1), 1),
    true
);

INSERT INTO member (household_id, full_name, role) VALUES
(1, 'Ayesha Khan', 'Admin'),
(1, 'Bilal Khan', 'Earning Member'),
(1, 'Sara Khan', 'Earning Member'),
(1, 'Hamza Khan', 'Dependent');

INSERT INTO user_account (member_id, email, password_hash)
SELECT m.member_id, seed.email, seed.password_hash
FROM (
    VALUES
        ('Ayesha Khan', 'ayesha@example.com', '$argon2id$v=19$m=65536,t=3,p=4$U8WXXv/3ctqPSi1PCx54FQ$ctpffjx70U9aZH8VxZmkibkNIU/wKurCUX0AVJCOsqo'),
        ('Bilal Khan', 'bilal@example.com', '$argon2id$v=19$m=65536,t=3,p=4$U8WXXv/3ctqPSi1PCx54FQ$ctpffjx70U9aZH8VxZmkibkNIU/wKurCUX0AVJCOsqo'),
        ('Sara Khan', 'sara@example.com', '$argon2id$v=19$m=65536,t=3,p=4$U8WXXv/3ctqPSi1PCx54FQ$ctpffjx70U9aZH8VxZmkibkNIU/wKurCUX0AVJCOsqo'),
        ('Hamza Khan', 'hamza@example.com', '$argon2id$v=19$m=65536,t=3,p=4$U8WXXv/3ctqPSi1PCx54FQ$ctpffjx70U9aZH8VxZmkibkNIU/wKurCUX0AVJCOsqo')
) AS seed(full_name, email, password_hash)
JOIN member AS m ON m.household_id = 1 AND m.full_name = seed.full_name;

INSERT INTO category (household_id, category_name, category_type) VALUES
(1, 'Salary', 'Income'), (1, 'Freelancing', 'Income'), (1, 'Business', 'Income'),
(1, 'Food', 'Expense'), (1, 'Utilities', 'Expense'), (1, 'Transport', 'Expense'),
(1, 'Education', 'Expense'), (1, 'Entertainment', 'Expense');

INSERT INTO income_source (household_id, source_name) VALUES
(1, 'Employer'), (1, 'Client'), (1, 'Family Business');

INSERT INTO account (household_id, account_name, account_type, owner_member_id, opening_balance, balance) VALUES
(1, 'Household Bank', 'Bank', (SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'ayesha@example.com'), 500000, 500000),
(1, 'Cash Wallet', 'Cash', NULL, 20000, 20000),
(1, 'Bilal Mobile Wallet', 'Mobile Wallet', (SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'bilal@example.com'), 50000, 50000);

INSERT INTO budget (household_id, category_id, budget_month, limit_amount) VALUES
(1, (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Food' AND category_type = 'Expense'),
 date_trunc('month', CURRENT_DATE - INTERVAL '2 months')::DATE, 30000),
(1, (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Utilities' AND category_type = 'Expense'),
 date_trunc('month', CURRENT_DATE - INTERVAL '1 month')::DATE, 15000),
(1, (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Education' AND category_type = 'Expense'),
 date_trunc('month', CURRENT_DATE)::DATE, 20000);

INSERT INTO bill (household_id, bill_name, amount_due, due_date, recurrence, category_id) VALUES
(1, 'Electricity', 12000, (date_trunc('month', CURRENT_DATE - INTERVAL '2 months') + INTERVAL '15 days')::DATE,
 'Monthly', (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Utilities' AND category_type = 'Expense')),
(1, 'Internet', 5000, (date_trunc('month', CURRENT_DATE - INTERVAL '1 month') + INTERVAL '25 days')::DATE,
 'Monthly', (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Utilities' AND category_type = 'Expense')),
(1, 'School Fee', 18000, (date_trunc('month', CURRENT_DATE - INTERVAL '2 months') + INTERVAL '10 days')::DATE,
 'Quarterly', (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Education' AND category_type = 'Expense'));

INSERT INTO savings_goal (household_id, goal_name, target_amount, target_date, created_by_member_id) VALUES
(1, 'Emergency Fund', 200000, (date_trunc('month', CURRENT_DATE) + INTERVAL '7 months')::DATE,
 (SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'ayesha@example.com')),
(1, 'Vacation Fund', 100000, (date_trunc('month', CURRENT_DATE) + INTERVAL '4 months')::DATE,
 (SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'bilal@example.com'));

INSERT INTO income (member_id, account_id, category_id, income_source_id, amount, transaction_date, description)
VALUES
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'bilal@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Salary' AND category_type = 'Income'),
 (SELECT income_source_id FROM income_source WHERE household_id = 1 AND source_name = 'Employer'), 180000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '2 months') + INTERVAL '1 day')::DATE, 'Salary - month 1'),
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'sara@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Freelancing' AND category_type = 'Income'),
 (SELECT income_source_id FROM income_source WHERE household_id = 1 AND source_name = 'Client'), 45000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '1 month') + INTERVAL '5 days')::DATE, 'Freelance payment - month 2'),
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'bilal@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Business' AND category_type = 'Income'),
 (SELECT income_source_id FROM income_source WHERE household_id = 1 AND source_name = 'Family Business'), 60000,
 LEAST(CURRENT_DATE, (date_trunc('month', CURRENT_DATE) + INTERVAL '3 days')::DATE), 'Business income - month 3');

INSERT INTO expense (member_id, account_id, category_id, amount, transaction_date, description)
VALUES
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'bilal@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Food' AND category_type = 'Expense'), 25000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '2 months') + INTERVAL '10 days')::DATE, 'Groceries'),
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'ayesha@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Utilities' AND category_type = 'Expense'), 12000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '2 months') + INTERVAL '15 days')::DATE, 'Electricity payment'),
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'sara@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Transport' AND category_type = 'Expense'), 9000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '1 month') + INTERVAL '8 days')::DATE, 'Commute'),
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'ayesha@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Utilities' AND category_type = 'Expense'), 20000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '1 month') + INTERVAL '25 days')::DATE, 'Internet and utilities'),
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'hamza@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Entertainment' AND category_type = 'Expense'), 5000,
 LEAST(CURRENT_DATE, (date_trunc('month', CURRENT_DATE) + INTERVAL '7 days')::DATE), 'Family activity'),
((SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'sara@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'),
 (SELECT category_id FROM category WHERE household_id = 1 AND category_name = 'Education' AND category_type = 'Expense'), 18000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '2 months') + INTERVAL '10 days')::DATE, 'School fee payment');

INSERT INTO bill_payment (bill_id, expense_id, period_month)
SELECT b.bill_id, e.expense_id, date_trunc('month', CURRENT_DATE - INTERVAL '2 months')::DATE
FROM bill b CROSS JOIN expense e
WHERE b.household_id = 1 AND b.bill_name = 'Electricity' AND e.description = 'Electricity payment';

INSERT INTO bill_payment (bill_id, expense_id, period_month)
SELECT b.bill_id, e.expense_id, date_trunc('month', CURRENT_DATE - INTERVAL '1 month')::DATE
FROM bill b CROSS JOIN expense e
WHERE b.household_id = 1 AND b.bill_name = 'Internet' AND e.description = 'Internet and utilities';

INSERT INTO bill_payment (bill_id, expense_id, period_month)
SELECT b.bill_id, e.expense_id, date_trunc('month', CURRENT_DATE - INTERVAL '2 months')::DATE
FROM bill b CROSS JOIN expense e
WHERE b.household_id = 1 AND b.bill_name = 'School Fee' AND e.description = 'School fee payment';

INSERT INTO savings_contribution (goal_id, member_id, account_id, amount, contribution_date, description)
VALUES
((SELECT goal_id FROM savings_goal WHERE household_id = 1 AND goal_name = 'Emergency Fund'),
 (SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'bilal@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'), 20000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '2 months') + INTERVAL '20 days')::DATE, 'Monthly contribution'),
((SELECT goal_id FROM savings_goal WHERE household_id = 1 AND goal_name = 'Emergency Fund'),
 (SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'sara@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'), 10000,
 (date_trunc('month', CURRENT_DATE - INTERVAL '1 month') + INTERVAL '20 days')::DATE, 'Monthly contribution'),
((SELECT goal_id FROM savings_goal WHERE household_id = 1 AND goal_name = 'Vacation Fund'),
 (SELECT m.member_id FROM user_account ua JOIN member m ON m.member_id = ua.member_id WHERE ua.email = 'bilal@example.com'),
 (SELECT account_id FROM account WHERE household_id = 1 AND account_name = 'Household Bank'), 15000,
 LEAST(CURRENT_DATE, (date_trunc('month', CURRENT_DATE) + INTERVAL '12 days')::DATE), 'Vacation savings');

UPDATE account a
SET balance = r.computed_balance
FROM v_account_reconciliation r
WHERE r.account_id = a.account_id;
