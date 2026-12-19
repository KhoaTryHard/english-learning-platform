package vn.group7.content;

import static org.junit.jupiter.api.Assertions.*;
import java.nio.file.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LocalMediaTest {
  @TempDir Path root;

  @Test void localFilesRequireOptInAndExactPath() throws Exception {
    var enabled = new Media("", true, root.toString());
    var disabled = new Media("", false, root.toString());
    String url = "/seed-media/toeic-upgrade/track-001.mp3";
    assertFalse(enabled.available(url));
    Files.write(root.resolve("track-001.mp3"), new byte[] {1, 2, 3});
    assertEquals(url, enabled.allowed(url).toString());
    assertTrue(enabled.available(url));
    assertFalse(disabled.available(url));
    assertThrows(RuntimeException.class, () -> disabled.allowed(url));
    for (String bad : new String[] {
      "/seed-media/toeic-upgrade/../track-001.mp3",
      "/seed-media/toeic-upgrade/%2e%2e/track-001.mp3",
      url + "?x=1", url + "#x", "file:///tmp/audio.mp3", "http://127.0.0.1/a.mp3"
    }) assertThrows(RuntimeException.class, () -> enabled.allowed(bad));
    Files.write(root.resolve("track-001.mp3"), new byte[0]);
    assertFalse(enabled.available(url));
  }
}
