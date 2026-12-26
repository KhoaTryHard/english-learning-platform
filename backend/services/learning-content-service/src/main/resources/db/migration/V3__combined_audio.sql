CREATE TABLE IF NOT EXISTS audio_file(
  audio_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name varchar(200) NOT NULL CHECK(char_length(btrim(file_name))>0),
  content_type varchar(32) NOT NULL CHECK(content_type IN ('audio/mpeg','audio/wav')),
  size_bytes integer NOT NULL CHECK(size_bytes>0 AND size_bytes<=5242880),
  data bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(octet_length(data)=size_bytes)
);
ALTER TABLE learning_content DROP CONSTRAINT learning_content_resource_url_check;
ALTER TABLE learning_content ADD CONSTRAINT learning_content_resource_url_check
  CHECK(resource_url IS NULL OR resource_url ~ '^https://' OR
        (type='LISTENING' AND resource_url ~ '^/seed-media/toeic-upgrade/track-[0-9]{3}[.]mp3$') OR
        resource_url ~ '^/api/v1/media/audio/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$');
GRANT SELECT,INSERT ON audio_file TO content_runtime;
