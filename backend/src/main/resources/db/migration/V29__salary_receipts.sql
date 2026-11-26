CREATE TABLE salary_receipts (
 transaction_id uuid PRIMARY KEY REFERENCES financial_transactions(id),
 request_key uuid NOT NULL UNIQUE,
 work_month date NOT NULL CHECK (extract(day FROM work_month)=1),
 part varchar(10) NOT NULL CHECK (part IN ('ADVANCE','FINAL')),
 CHECK (extract(year FROM work_month) BETWEEN 1 AND 9999)
);
CREATE INDEX salary_receipts_work_month ON salary_receipts(work_month);
