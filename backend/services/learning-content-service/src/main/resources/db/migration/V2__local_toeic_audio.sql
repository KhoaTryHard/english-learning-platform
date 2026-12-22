ALTER TABLE learning_content
    DROP CONSTRAINT learning_content_resource_url_check,
    ADD CONSTRAINT learning_content_resource_url_check CHECK (
        resource_url IS NULL OR resource_url ~ '^https://' OR
        (type = 'LISTENING' AND resource_url ~ '^/seed-media/toeic-upgrade/track-[0-9]{3}[.]mp3$')
    );
