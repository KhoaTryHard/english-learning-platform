package vn.group7.core;

import java.nio.file.*;
import java.time.Instant;

/** Local TEST synchronization only; disabled unless explicitly armed in the test container. */
public final class FinalTestProbe {
  private FinalTestProbe() {}

  public static void record(String point, String identity) {
    if (!"1".equals(System.getenv("FINAL_TEST_FAULTS"))) return;
    String directory = System.getenv("FINAL_TEST_FAULT_DIR");
    if (directory == null) return;
    try {
      Files.writeString(Path.of(directory, point + ".hit"), identity);
    } catch (java.io.IOException e) {
      throw new IllegalStateException("TEST probe IO failure", e);
    }
  }

  public static void await(String point) {
    if (!"1".equals(System.getenv("FINAL_TEST_FAULTS"))) return;
    String directory = System.getenv("FINAL_TEST_FAULT_DIR");
    if (directory == null) return;
    Path arm = Path.of(directory, point + ".arm");
    if (!Files.isRegularFile(arm)) return;
    try {
      Files.writeString(Path.of(directory, point + ".hit"), Instant.now().toString());
      long deadline = System.nanoTime() + java.util.concurrent.TimeUnit.SECONDS.toNanos(120);
      while (Files.exists(arm)) {
        if (System.nanoTime() >= deadline) throw new IllegalStateException("TEST probe timed out");
        Thread.sleep(100);
      }
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException("TEST probe interrupted", e);
    } catch (java.io.IOException e) {
      throw new IllegalStateException("TEST probe IO failure", e);
    }
  }
}
