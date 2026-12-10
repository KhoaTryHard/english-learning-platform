package vn.group7.progress;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.file.*;
import java.security.KeyPairGenerator;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import vn.group7.core.*;

class StatisticsHttpTest {
  static final String PATH = "/api/v1/admin/statistics";
  @TempDir static Path keys;
  TokenCodec api;
  StatisticsSourcesTest.FakeClient client;
  MockMvc mvc;

  @BeforeAll static void keys() throws Exception {
    for (String name : List.of("api", "progress", "user")) {
      var generator = KeyPairGenerator.getInstance("RSA");
      generator.initialize(2048);
      var pair = generator.generateKeyPair();
      Files.writeString(keys.resolve(name + ".private.pem"), ProgressHttpTest.pem("PRIVATE", pair.getPrivate().getEncoded()));
      Files.writeString(keys.resolve(name + ".public.pem"), ProgressHttpTest.pem("PUBLIC", pair.getPublic().getEncoded()));
    }
  }

  @BeforeEach void setup() {
    api = new TokenCodec(keys.toString(), "api");
    client = new StatisticsSourcesTest.FakeClient();
    client.responses.put(StatisticsSourcesTest.coursePage(0), StatisticsSourcesTest.page(List.of(), 0, 0));
    var cohort = StatisticsSourcesTest.page(List.of(), 0, 0);
    cohort.put("totalLearnersGlobal", 0);
    client.responses.put(StatisticsSourcesTest.cohortPage(0), cohort);
    client.responses.put(StatisticsSourcesTest.METRICS, Map.of("courses", List.of(), "generatedAt", StatisticsSourcesTest.NOW));
    var sources = new StatisticsSources(client, "http://user", "http://content", "http://assessment");
    var service = new StatisticsService(null, sources, Clock.systemUTC());
    mvc = MockMvcBuilders.standaloneSetup(new StatisticsController(service))
        .setControllerAdvice(new Errors())
        .addFilters(new ServiceGuard(new TokenCodec(keys.toString(), "progress"), "progress")).build();
  }

  org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder signed(String role, String path) {
    String assertion = api.sign("principal", "progress", Map.of("sub", UUID.randomUUID().toString(),
        "role", role, "sessionJti", UUID.randomUUID().toString(), "method", "GET", "path", path),
        Instant.now().plusSeconds(15));
    return get(PATH).header("Authorization", "Bearer " + api.service("progress"))
        .header("X-Gateway-Principal", assertion);
  }

  @Test void adminOnlySignedGatewayIdentityAndBoundAssertionAreRequired() throws Exception {
    mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
    mvc.perform(signed("LEARNER", PATH)).andExpect(status().isForbidden());
    mvc.perform(signed("ADMIN", "/api/v1/me/history")).andExpect(status().isUnauthorized());
    mvc.perform(get(PATH).header("Authorization", "Bearer " + new TokenCodec(keys.toString(), "user").service("progress")))
        .andExpect(status().isForbidden());
    assertTrue(client.requests.isEmpty());
    mvc.perform(signed("ADMIN", PATH)).andExpect(status().isOk())
        .andExpect(jsonPath("$.totalLearners").value(0)).andExpect(jsonPath("$.courses").isEmpty())
        .andExpect(jsonPath("$.syncState").value("EVENTUAL"));
  }

  @Test void invalidFiltersReturn400MissingCourse404AndSourceFailure503() throws Exception {
    mvc.perform(signed("ADMIN", PATH).param("courseId", "invalid")).andExpect(status().isBadRequest());
    mvc.perform(signed("ADMIN", PATH).param("levelId", StatisticsSourcesTest.LEVEL.toString()))
        .andExpect(status().isBadRequest());
    String course = StatisticsSourcesTest.COURSE.toString();
    String context = "/internal/v1/courses/" + course + "/context";
    client.failures.put(context, ApiError.missing());
    mvc.perform(signed("ADMIN", PATH).param("courseId", course)).andExpect(status().isNotFound());
    client.failures.remove(context);
    client.responses.put(context, StatisticsSourcesTest.course(StatisticsSourcesTest.COURSE));
    mvc.perform(signed("ADMIN", PATH).param("courseId", course).param("levelId", UUID.randomUUID().toString()))
        .andExpect(status().isBadRequest());
    client.failures.put(StatisticsSourcesTest.METRICS, ApiError.dependency());
    mvc.perform(signed("ADMIN", PATH)).andExpect(status().isServiceUnavailable())
        .andExpect(jsonPath("$.code").value("DEPENDENCY_UNAVAILABLE"));
  }
}
