# Admin import and audio candidate

Review public-v0.2-admin.yaml against the frozen public v0.1 and reconcile with the enrollment proposal before integration. Regenerate types using `npm run types:api`. Upload and preview precede atomic lesson creation. A failed import does not delete existing audio. Admins can preview unlinked files. Learners need a published listening item under a published lesson, module and course.

Before enabling MIGRATE, back up and inspect the successful Content Flyway V2 script and checksum. Use CONTENT_V2_HISTORY=seed (default) for new databases, V1 or V2__local_test_media.sql. Use toeic for V2__local_toeic_audio.sql and audio for V2__audio_file.sql. Stop for unknown scripts or mismatched checksums. Exactly one V2 directory is selected. V3 adds audio storage if absent and preserves HTTPS, local TOEIC and uploaded audio references. Validate counts and playback on an isolated copy before deploying. Never repair Flyway history to bypass a failed validation.
