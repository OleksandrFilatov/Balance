ALTER TABLE financial_transactions ADD COLUMN budget_month date;
ALTER TABLE financial_transactions ADD CONSTRAINT transaction_budget_month_first_day CHECK (budget_month IS NULL OR (extract(day from budget_month)=1 AND budget_month BETWEEN DATE '0001-01-01' AND DATE '9999-12-01'));
CREATE INDEX transaction_budget_month_idx ON financial_transactions(budget_month) WHERE NOT deleted;
