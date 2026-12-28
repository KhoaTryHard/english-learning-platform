-- learning_setup remains the preferred course for older clients and new sessions.
CREATE TABLE course_enrollment (
    user_id uuid NOT NULL REFERENCES learning_setup(user_id) ON DELETE CASCADE,
    course_id uuid NOT NULL,
    level_id uuid NOT NULL,
    updated_at timestamptz NOT NULL,
    PRIMARY KEY (user_id, course_id)
);
CREATE INDEX enrollment_cohort ON course_enrollment(course_id, level_id, user_id);
GRANT SELECT, INSERT, UPDATE ON course_enrollment TO user_runtime;

-- Serialize enrollment changes with the existing per-user preference write.
CREATE FUNCTION remember_course_enrollment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO course_enrollment(user_id, course_id, level_id, updated_at)
    VALUES (NEW.user_id, NEW.current_course_id, NEW.current_level_id, NEW.updated_at)
    ON CONFLICT (user_id, course_id) DO UPDATE
    SET level_id = EXCLUDED.level_id, updated_at = EXCLUDED.updated_at;
    RETURN NEW;
END
$$;
CREATE TRIGGER remember_enrollment AFTER INSERT OR UPDATE ON learning_setup
    FOR EACH ROW EXECUTE FUNCTION remember_course_enrollment();

INSERT INTO course_enrollment(user_id, course_id, level_id, updated_at)
SELECT user_id, current_course_id, current_level_id, updated_at FROM learning_setup;
