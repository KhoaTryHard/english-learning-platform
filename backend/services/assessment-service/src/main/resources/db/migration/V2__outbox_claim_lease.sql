ALTER TABLE outbox_event ADD COLUMN claim_token UUID;
ALTER TABLE outbox_event ADD COLUMN claim_until TIMESTAMP WITH TIME ZONE;
CREATE INDEX outbox_pending_claim ON outbox_event(status, claim_until, occurred_at, event_id);
