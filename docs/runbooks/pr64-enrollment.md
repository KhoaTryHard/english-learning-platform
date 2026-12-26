# Enrollment and local playback review

Public and internal 0.2 are proposals for coordinated rollout. The v0.1 and internal v0.1.1 baselines remain frozen. Review learning setup, assessment level snapshots and statistics together. Generate frontend types with `npm run types:api`. Deploy User, Assessment and Progress together before enabling the new client. The preferred enrollment remains available to older clients.

Inspect successful Flyway history before migration. For a new, V1 or V2__local_test_media.sql Content database use the default seed history. For V2__local_toeic_audio.sql set CONTENT_V2_HISTORY=toeic in the migration environment. Stop for any other V2. Never change applied checksums. Back up and test on a copy first. The User migration copies existing preferences and retains their IDs.

For local TOEIC testing only, use an isolated demo project. Append infra/compose.real-data.yaml to the local demo Compose files, set REAL_DATA_DIR to the absolute extracted .local/real-data path and FRONTEND_ORIGIN to http://127.0.0.1:5174. Keep package-checksums.json or the original TOEIC-system-seed-v1.zip in .local. The media mount is read-only. Local playback is off by default. Reserve scripts/seed-real-data.py all for a fresh isolated project with its own credentials and checkpoint. Never run it against an existing demo. Keep data and secrets outside version control.
