ALTER TABLE work_shifts ADD COLUMN shift_name varchar(60);
CREATE TABLE work_shift_patterns (
 effective_from date PRIMARY KEY CHECK(effective_from BETWEEN date '0001-01-01' AND date '9999-12-31'),
 first_name varchar(60) NOT NULL CHECK(length(trim(first_name))>0),
 first_start time NOT NULL, first_end time NOT NULL CHECK(first_start<>first_end),
 second_name varchar(60) NOT NULL CHECK(length(trim(second_name))>0),
 second_start time NOT NULL, second_end time NOT NULL CHECK(second_start<>second_end),
 version bigint NOT NULL CHECK(version>0)
);
