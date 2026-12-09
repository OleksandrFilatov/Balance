CREATE TABLE work_employment (
 id boolean PRIMARY KEY CHECK(id),
 end_date date CHECK(end_date BETWEEN date '0001-01-01' AND date '9999-12-31'),
 version bigint NOT NULL DEFAULT 0
);
INSERT INTO work_employment(id) VALUES(true);
