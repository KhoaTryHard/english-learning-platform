package db.migration;

import java.sql.SQLException;
import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

public class V3__course_only extends BaseJavaMigration {
  @Override
  public void migrate(Context context) throws SQLException {
    var connection = context.getConnection();
    try (var statement = connection.createStatement()) {
      if ("H2".equals(connection.getMetaData().getDatabaseProductName())) {
        // Empty integration-test databases use generated constraint names.
        statement.execute("ALTER TABLE outbox_event DROP COLUMN schema_version");
        statement.execute("ALTER TABLE outbox_event ADD COLUMN schema_version INTEGER NOT NULL");
      } else {
        statement.execute("ALTER TABLE outbox_event DROP CONSTRAINT outbox_event_schema_version_check");
        // Keep the original outbox bytes for delivery and replay, including pending v1 events.
        statement.execute("UPDATE submission SET snapshot = (snapshot::jsonb - 'levelIdAtStart')::text"
            + " WHERE jsonb_exists(snapshot::jsonb, 'levelIdAtStart')");
        statement.execute("UPDATE result SET payload = (payload::jsonb - 'levelIdAtStart')::text"
            + " WHERE jsonb_exists(payload::jsonb, 'levelIdAtStart')");
      }
      statement.execute("ALTER TABLE outbox_event ADD CONSTRAINT outbox_event_schema_version_check"
          + " CHECK (schema_version IN (1, 2))");
    }
  }
}
