CREATE OR REPLACE FUNCTION remember_course_enrollment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO course_enrollment(user_id, course_id, updated_at)
    VALUES (NEW.user_id, NEW.current_course_id, NEW.updated_at)
    ON CONFLICT (user_id, course_id) DO UPDATE SET updated_at = EXCLUDED.updated_at;
    RETURN NEW;
END
$$;

ALTER TABLE learning_setup DROP COLUMN current_level_id;
ALTER TABLE course_enrollment DROP COLUMN level_id;
CREATE INDEX enrollment_by_course ON course_enrollment(course_id, user_id);
CREATE INDEX setup_by_course ON learning_setup(current_course_id, user_id);
