-- Local paths are additionally gated by LOCAL_MEDIA_ENABLED at the application boundary.
ALTER TABLE learning_content DROP CONSTRAINT learning_content_resource_url_check;
ALTER TABLE learning_content ADD CONSTRAINT learning_content_resource_url_check
 CHECK(resource_url IS NULL OR resource_url ~ '^https://' OR
       resource_url ~ '^/seed-media/toeic-upgrade/track-[0-9]{3}\.mp3$');
