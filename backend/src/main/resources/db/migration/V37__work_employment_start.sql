ALTER TABLE work_employment
 ADD COLUMN start_date date CHECK(start_date BETWEEN date '0001-01-01' AND date '9999-12-31'),
 ADD CONSTRAINT work_employment_period CHECK(start_date IS NULL OR end_date IS NULL OR start_date<=end_date);
