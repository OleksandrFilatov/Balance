-- A full supplier bill may exceed the owner's remaining household contribution.
-- The existing payment amount and parts record only the credit against that contribution.
CREATE TABLE household_direct_payments (
 payment_id uuid PRIMARY KEY REFERENCES household_bill_payments(id),
 template_id uuid NOT NULL REFERENCES recurring_templates(id),
 cash_amount numeric(19,2) NOT NULL CHECK(cash_amount>0 AND cash_amount<>'NaN'::numeric)
);
