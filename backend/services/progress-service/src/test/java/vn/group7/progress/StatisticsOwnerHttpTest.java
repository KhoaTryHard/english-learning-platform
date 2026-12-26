package vn.group7.progress;

import static org.junit.jupiter.api.Assertions.*;

import com.sun.net.httpserver.HttpServer;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.file.*;
import java.security.KeyPairGenerator;
import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import vn.group7.core.*;

/** Real signed HTTP with owner doubles, not LIVE owner acceptance. */
class StatisticsOwnerHttpTest {
  @TempDir Path keys;
  HttpServer server;
  final List<String> calls = new CopyOnWriteArrayList<>();

  @AfterEach void stop() { if (server != null) server.stop(0); }

  @Test void ownerRequestsUseProgressServiceJwtAndRetainDecimalPrecision() throws Exception {
    var generator = KeyPairGenerator.getInstance("RSA");
    generator.initialize(2048);
    var pair = generator.generateKeyPair();
    Files.writeString(keys.resolve("progress.private.pem"), ProgressHttpTest.pem("PRIVATE", pair.getPrivate().getEncoded()));
    Files.writeString(keys.resolve("progress.public.pem"), ProgressHttpTest.pem("PUBLIC", pair.getPublic().getEncoded()));
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext("/", exchange -> {
      String path = exchange.getRequestURI().getPath();
      String owner = path.contains("learners") ? "user" : path.contains("courses") ? "content" : "assessment";
      try {
        var claims = new TokenCodec(keys.toString(), owner).verify(
            TokenCodec.bearer(exchange.getRequestHeaders().getFirst("Authorization")), "service", owner);
        assertEquals("progress", claims.getSubject());
        assertEquals("GET", exchange.getRequestMethod());
        assertNull(exchange.getRequestHeaders().getFirst("Cookie"));
        calls.add(exchange.getRequestURI().toString());
        Object response;
        if (owner.equals("content")) {
          response = StatisticsSourcesTest.course(StatisticsSourcesTest.COURSE);
        } else if (owner.equals("user")) {
          var cohort = StatisticsSourcesTest.page(List.of(), 0, 0);
          cohort.put("totalLearnersGlobal", 7);
          response = cohort;
        } else {
          var row = StatisticsSourcesTest.metrics();
          row.put("levelId", StatisticsSourcesTest.LEVEL.toString());
          row.put("quizTestScoreSum", new BigDecimal("100.0149999999999999999999999"));
          response = Map.of("courses", List.of(row), "generatedAt", StatisticsSourcesTest.NOW);
        }
        byte[] body = Json.text(response).getBytes(java.nio.charset.StandardCharsets.UTF_8);
        exchange.getResponseHeaders().set("Content-Type", "application/json");
        exchange.sendResponseHeaders(200, body.length);
        exchange.getResponseBody().write(body);
      } finally { exchange.close(); }
    });
    server.start();
    String base = "http://127.0.0.1:" + server.getAddress().getPort();
    var sources = new StatisticsSources(new OwnerClient(new TokenCodec(keys.toString(), "progress")), base, base, base);
    assertEquals(3, sources.courses(StatisticsSourcesTest.COURSE).getFirst().totalLessons());
    assertEquals(7, sources.cohort(StatisticsSourcesTest.COURSE, StatisticsSourcesTest.LEVEL).totalLearners());
    assertEquals(new BigDecimal("100.0149999999999999999999999"),
        sources.metrics(StatisticsSourcesTest.COURSE, StatisticsSourcesTest.LEVEL).get(StatisticsSourcesTest.COURSE).scoreSum());
    assertEquals(List.of("/internal/v1/courses/" + StatisticsSourcesTest.COURSE + "/context",
        "/internal/v1/learners/cohort?courseId=" + StatisticsSourcesTest.COURSE + "&levelId=" + StatisticsSourcesTest.LEVEL + "&page=0&size=100",
        "/internal/v1/statistics/assessment-results?courseId=" + StatisticsSourcesTest.COURSE + "&levelId=" + StatisticsSourcesTest.LEVEL), calls);
  }
}
