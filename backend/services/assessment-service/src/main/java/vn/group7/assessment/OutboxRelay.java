package vn.group7.assessment;

import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** At-least-once: replay after publish/mark failure always reuses the stored eventId. */
public class OutboxRelay {
  private final JdbcTemplate db;
  private final EventPublisher publisher;
  private final TransactionTemplate tx;
  private final java.time.Clock clock;
  private final java.time.Duration lease;

  public OutboxRelay(JdbcTemplate db, EventPublisher publisher) {
    this.db = db;
    this.publisher = publisher;
    this.tx = new TransactionTemplate(new DataSourceTransactionManager(db.getDataSource()));
    this.clock = java.time.Clock.systemUTC();
    this.lease = java.time.Duration.ofSeconds(60);
  }

  public int runBatch(int limit) {
    if (limit < 1 || limit > 100) throw new IllegalArgumentException("Invalid outbox batch size");
    if (org.springframework.transaction.support.TransactionSynchronizationManager.isActualTransactionActive())
      throw new IllegalStateException("Relay must be invoked outside a database transaction");
    int sent = 0;
    for (int i = 0; i < limit; i++) {
      var claimed = claim(1);
      if (claimed.isEmpty()) break;
      var row = claimed.getFirst();
      String eventId = row.get("event_id").toString();
      String token = row.get("claim_token").toString();
      try {
        publisher.publish(
            row.get("topic").toString(),
            row.get("partition_key").toString(),
            row.get("payload").toString());
      } catch (Exception failure) {
        if (failure instanceof InterruptedException) Thread.currentThread().interrupt();
        release(eventId, token, "PUBLISH_FAILED");
        break;
      }
      try {
        vn.group7.core.FinalTestProbe.await("after-publish");
        sent += markSent(eventId, token);
      } catch (RuntimeException failure) {
        // A process crash has the same effect: the lease remains until it expires.
        // Tests and graceful failures release the claim so a caller can retry immediately.
        release(eventId, token, "MARK_FAILED");
        throw failure;
      }
    }
    return sent;
  }

  private List<java.util.Map<String, Object>> claim(int limit) {
    return tx.execute(
        status -> {
          var rows =
              db.queryForList(
                  "SELECT * FROM outbox_event WHERE status='PENDING' AND (claim_until IS NULL OR"
                      + " claim_until<?) ORDER BY occurred_at,event_id LIMIT ? FOR UPDATE SKIP LOCKED",
                  java.sql.Timestamp.from(clock.instant()),
                  limit);
          var claimed = new java.util.ArrayList<java.util.Map<String, Object>>();
          for (var row : rows) {
            String eventToken = java.util.UUID.randomUUID().toString();
            db.update(
                "UPDATE outbox_event SET claim_token=?,claim_until=? WHERE event_id=? AND"
                    + " status='PENDING'",
                java.util.UUID.fromString(eventToken),
                java.sql.Timestamp.from(clock.instant().plus(lease)),
                row.get("event_id"));
            var copy = new java.util.LinkedHashMap<>(row);
            copy.put("claim_token", eventToken);
            claimed.add(copy);
          }
          return claimed;
        });
  }

  private int markSent(String eventId, String token) {
    return tx.execute(
        status ->
            db.update(
                "UPDATE outbox_event SET status='SENT',last_error=NULL,claim_token=NULL,"
                    + "claim_until=NULL WHERE event_id=? AND claim_token=? AND status='PENDING'",
                java.util.UUID.fromString(eventId),
                java.util.UUID.fromString(token)));
  }

  private void release(String eventId, String token, String error) {
    tx.executeWithoutResult(
        status ->
            db.update(
                "UPDATE outbox_event SET retry_count=retry_count+1,last_error=?,claim_token=NULL,"
                    + "claim_until=NULL WHERE event_id=? AND claim_token=? AND status='PENDING'",
                error,
                java.util.UUID.fromString(eventId),
                java.util.UUID.fromString(token)));
  }
}
