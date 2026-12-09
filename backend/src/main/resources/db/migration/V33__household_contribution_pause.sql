CREATE TABLE household_pause_state(id boolean PRIMARY KEY CHECK(id),version bigint NOT NULL DEFAULT 0);
INSERT INTO household_pause_state(id) VALUES(true);
CREATE TABLE household_pause_periods(
 from_month date PRIMARY KEY CHECK(extract(day FROM from_month)=1),
 through_month date CHECK(extract(day FROM through_month)=1 AND through_month>=from_month)
);
