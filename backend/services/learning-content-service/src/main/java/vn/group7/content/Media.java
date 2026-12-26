package vn.group7.content;

import java.net.*;
import java.net.http.*;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import vn.group7.core.*;

@Component
public class Media {
  private static final Pattern LOCAL_TRACK =
      Pattern.compile("/seed-media/toeic-upgrade/(track-[0-9]{3}\\.mp3)");
  private final Path mediaDirectory;
  private final Set<String> hosts;
  private final HttpClient http =
      HttpClient.newBuilder()
          .connectTimeout(Duration.ofSeconds(2))
          .followRedirects(HttpClient.Redirect.NEVER)
          .build();

  private final Db db;

  public Media(
      @Value("${platform.media-hosts:}") String h,
      @Value("${LOCAL_MEDIA_ENABLED:false}") boolean enabled,
      @Value("${LOCAL_MEDIA_DIR:}") String directory,
      Db d) {
    hosts = new HashSet<>(Arrays.asList(h.toLowerCase(Locale.ROOT).split(",")));
    mediaDirectory = enabled && !directory.isBlank() ? Path.of(directory) : null;
    db = d;
  }

  /** Audio uploaded through the admin UI and stored by this service. */
  private boolean uploaded(String url) {
    return url != null
        && AudioController.INTERNAL.matcher(url).matches()
        && db.count(
                "SELECT count(*) FROM audio_file WHERE audio_id=?",
                UUID.fromString(url.substring(AudioController.PREFIX.length())))
            > 0;
  }

  public URI allowed(String url) {
    if (url != null && AudioController.INTERNAL.matcher(url).matches()) {
      if (!uploaded(url)) throw ApiError.bad("resourceUrl", "File âm thanh đã tải lên không tồn tại");
      return URI.create(url);
    }
    try {
      var u = URI.create(url);
      if (mediaDirectory != null && LOCAL_TRACK.matcher(url).matches()) return u;
      if (!"https".equals(u.getScheme())
          || u.getHost() == null
          || u.getUserInfo() != null
          || u.getFragment() != null
          || (u.getPort() != -1 && u.getPort() != 443)
          || !hosts.contains(u.getHost().toLowerCase(Locale.ROOT))) throw new Exception();
      for (var a : InetAddress.getAllByName(u.getHost()))
        if (a.isAnyLocalAddress()
            || a.isLoopbackAddress()
            || a.isLinkLocalAddress()
            || a.isSiteLocalAddress()
            || a.isMulticastAddress()
            || a.getHostAddress().startsWith("fc")
            || a.getHostAddress().startsWith("fd")) throw new Exception();
      return u;
    } catch (Exception e) {
      throw ApiError.bad("resourceUrl", "Cần HTTPS trên media host công khai được cấu hình");
    }
  }

  public boolean available(String url) {
    if (url != null && AudioController.INTERNAL.matcher(url).matches()) return uploaded(url);
    try {
      var u = allowed(url);
      if (!u.isAbsolute()) {
        var file = mediaDirectory.resolve(Path.of(url).getFileName());
        return Files.isRegularFile(file, LinkOption.NOFOLLOW_LINKS)
            && Files.isReadable(file)
            && Files.size(file) > 0;
      }
      var r =
          http.send(
              HttpRequest.newBuilder(u)
                  .timeout(Duration.ofSeconds(3))
                  .method("HEAD", HttpRequest.BodyPublishers.noBody())
                  .build(),
              HttpResponse.BodyHandlers.discarding());
      return r.statusCode() == 200
          && r.headers().firstValue("Content-Type").orElse("").startsWith("audio/");
    } catch (Exception e) {
      return false;
    }
  }
}
