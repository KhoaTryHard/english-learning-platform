package vn.group7.content;

import java.net.*;
import java.net.http.*;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import vn.group7.core.*;

@Component
public class Media {
  private final Set<String> hosts;
  private final boolean localEnabled;
  private final Path localRoot;
  private static final String LOCAL_PREFIX = "/seed-media/toeic-upgrade/";
  private final HttpClient http =
      HttpClient.newBuilder()
          .connectTimeout(Duration.ofSeconds(2))
          .followRedirects(HttpClient.Redirect.NEVER)
          .build();

  public Media(
      @Value("${platform.media-hosts:}") String h,
      @Value("${platform.local-media-enabled:false}") boolean localEnabled,
      @Value("${platform.local-media-root:/seed-media}") String localRoot) {
    hosts = new HashSet<>(Arrays.asList(h.toLowerCase(Locale.ROOT).split(",")));
    this.localEnabled = localEnabled;
    this.localRoot = Path.of(localRoot).toAbsolutePath().normalize();
  }

  private boolean local(String url) {
    return url != null && url.matches("/seed-media/toeic-upgrade/track-[0-9]{3}\\.mp3");
  }

  public URI allowed(String url) {
    try {
      if (localEnabled && local(url)) return URI.create(url);
      var u = URI.create(url);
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
    try {
      if (local(url)) {
        if (!localEnabled) return false;
        Path root = localRoot.toRealPath();
        Path file = root.resolve(url.substring(LOCAL_PREFIX.length())).toRealPath();
        return file.startsWith(root) && Files.isRegularFile(file) && Files.size(file) > 0;
      }
      var u = allowed(url);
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
