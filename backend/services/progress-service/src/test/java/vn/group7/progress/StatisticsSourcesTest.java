package vn.group7.progress;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.*;
import vn.group7.core.*;

class StatisticsSourcesTest {
  static final UUID COURSE = UUID.randomUUID(), LEVEL = UUID.randomUUID();
  static final String NOW = "2026-12-08T10:00:00Z";
  FakeClient client;
  StatisticsSources sources;

  static class FakeClient extends OwnerClient {
    final Map<String, Map<String, Object>> responses = new HashMap<>();
    final List<String> requests = new ArrayList<>();
    final Map<String, ApiError> failures = new HashMap<>();
    FakeClient() { super(null); }
    @Override public Map<String, Object> get(String base, String path, String owner) {
      assertEquals("http://" + owner, base);
      requests.add(path);
      if (failures.containsKey(path)) throw failures.get(path);
      assertTrue(responses.containsKey(path), "Unexpected owner request: " + path);
      return responses.get(path);
    }
  }

  @BeforeEach void setup() {
    client = new FakeClient();
    sources = new StatisticsSources(client, "http://user", "http://content", "http://assessment");
  }

  @Test void validSupplementaryUnicodeLevelNameUsesCodePoints() {
    var value = course(COURSE);
    value.put("levels", List.of(Map.of("levelId", LEVEL.toString(), "courseId", COURSE.toString(),
        "name", "😀".repeat(200))));
    client.responses.put("/internal/v1/courses/" + COURSE + "/context", value);
    assertEquals(Set.of(LEVEL), sources.courses(COURSE).getFirst().levels());
  }

  static Map<String, Object> course(UUID id) {
    return Json.nullable("courseId", id.toString(), "published", false, "totalLessons", 3,
        "levels", List.of(Map.of("levelId", LEVEL.toString(), "courseId", id.toString(), "name", "A1")),
        "generatedAt", NOW);
  }

  static Map<String, Object> learner(UUID id, UUID course, UUID level) {
    return Json.nullable("userId", id.toString(), "currentCourseId", course == null ? null : course.toString(),
        "currentLevelId", level == null ? null : level.toString());
  }

  static Map<String, Object> page(List<?> items, int page, long total) {
    return Json.nullable("items", items, "page", page, "size", 100, "totalElements", total, "generatedAt", NOW);
  }

  static Map<String, Object> metrics() {
    return Json.nullable("courseId", COURSE.toString(), "levelId", null,
        "attemptCounts", Map.of("EXERCISE", 4, "QUIZ", 2, "TEST", 1),
        "quizTestScoreSum", new BigDecimal("100.014"), "quizTestResultCount", 3);
  }

  static String coursePage(int n) { return "/internal/v1/courses/contexts?page=" + n + "&size=100"; }
  static String cohortPage(int n) { return "/internal/v1/learners/cohort?page=" + n + "&size=100"; }
  static final String METRICS = "/internal/v1/statistics/assessment-results";

  @Test void readsAllPagesWithoutDroppingHiddenCoursesOrLearnersWithoutSetup() {
    var courses = new ArrayList<Map<String, Object>>();
    var learners = new ArrayList<Map<String, Object>>();
    for (int i = 0; i < 101; i++) {
      courses.add(course(UUID.randomUUID()));
      learners.add(learner(UUID.randomUUID(), null, null));
    }
    client.responses.put(coursePage(0), page(courses.subList(0, 100), 0, 101));
    client.responses.put(coursePage(1), page(courses.subList(100, 101), 1, 101));
    client.responses.put(cohortPage(0), page(learners.subList(0, 100), 0, 101));
    client.responses.put(cohortPage(1), page(learners.subList(100, 101), 1, 101));
    client.responses.get(cohortPage(0)).put("totalLearnersGlobal", 101);
    client.responses.get(cohortPage(1)).put("totalLearnersGlobal", 101);
    assertEquals(101, sources.courses(null).size());
    var cohort = sources.cohort(null, null);
    assertEquals(101, cohort.learners().size());
    assertEquals(101, cohort.totalLearners());
    assertEquals(List.of(coursePage(0), coursePage(1), cohortPage(0), cohortPage(1)), client.requests);
  }

  @Test void countsEachCourseMembershipWithoutDuplicatingTheGlobalLearner() {
    UUID user = UUID.randomUUID(), other = UUID.randomUUID(), otherLevel = UUID.randomUUID();
    var row = learner(user, COURSE, LEVEL);
    row.put("otherCourses", Map.of(other.toString(), otherLevel.toString()));
    var response = page(List.of(row), 0, 1);
    response.put("totalLearnersGlobal", 1);
    client.responses.put(cohortPage(0), response);
    var cohort = sources.cohort(null, null);
    assertEquals(1, cohort.totalLearners());
    assertEquals(2, cohort.learners().size());
    assertTrue(cohort.learners().contains(new StatisticsSources.Learner(user, other, otherLevel)));
  }

  @Test void filterQueriesPreserveGlobalCountAndUseApprovedMetricsShape() {
    String filter = "?courseId=" + COURSE + "&levelId=" + LEVEL;
    String path = "/internal/v1/learners/cohort" + filter + "&page=0&size=100";
    var cohort = page(List.of(learner(UUID.randomUUID(), COURSE, LEVEL)), 0, 1);
    cohort.put("totalLearnersGlobal", 12);
    client.responses.put(path, cohort);
    var row = metrics(); row.put("levelId", LEVEL.toString());
    client.responses.put(METRICS + filter, Map.of("courses", List.of(row), "generatedAt", NOW));
    assertEquals(12, sources.cohort(COURSE, LEVEL).totalLearners());
    var actual = sources.metrics(COURSE, LEVEL).get(COURSE);
    assertEquals(4L, actual.attempts().get("EXERCISE"));
    assertEquals(new BigDecimal("100.014"), actual.scoreSum());
    assertEquals(3, actual.resultCount());
  }

  @Test void changedTotalsDuplicateRowsAndTruncatedPagesAre503() {
    var items = new ArrayList<Map<String, Object>>();
    for (int i = 0; i < 100; i++) items.add(course(UUID.randomUUID()));
    client.responses.put(coursePage(0), page(items, 0, 101));
    client.responses.put(coursePage(1), page(List.of(course(UUID.randomUUID())), 1, 102));
    assert503(() -> sources.courses(null));
    client.responses.put(coursePage(1), page(List.of(items.getFirst()), 1, 101));
    assert503(() -> sources.courses(null));
    client.responses.put(coursePage(1), page(List.of(), 1, 101));
    assert503(() -> sources.courses(null));
    client.responses.get(coursePage(0)).put("size", 0);
    assert503(() -> sources.courses(null));
  }

  @Test void malformedCohortAndFilteredLeakageCannotBecomeSuccess() {
    String path = "/internal/v1/learners/cohort?courseId=" + COURSE + "&page=0&size=100";
    var body = page(List.of(learner(UUID.randomUUID(), UUID.randomUUID(), LEVEL)), 0, 1);
    body.put("totalLearnersGlobal", 3);
    client.responses.put(path, body);
    assert503(() -> sources.cohort(COURSE, null));
    body.put("items", List.of(learner(UUID.randomUUID(), COURSE, null)));
    assert503(() -> sources.cohort(COURSE, null));
    body.put("items", List.of(learner(UUID.randomUUID(), COURSE, LEVEL)));
    body.put("totalLearnersGlobal", 0);
    assert503(() -> sources.cohort(COURSE, null));
    body.put("totalLearnersGlobal", 3);
    body.put("generatedAt", "invalid");
    assert503(() -> sources.cohort(COURSE, null));
  }

  @Test void malformedNumbersIdsAndConflictingMetricsAre503() {
    for (Object bad : List.of(-1, "3", 1.5)) {
      var row = metrics(); row.put("quizTestResultCount", bad);
      client.responses.put(METRICS, Map.of("courses", List.of(row), "generatedAt", NOW));
      assert503(() -> sources.metrics(null, null));
    }
    var row = metrics(); row.put("quizTestScoreSum", 301);
    client.responses.put(METRICS, Map.of("courses", List.of(row), "generatedAt", NOW));
    assert503(() -> sources.metrics(null, null));
    row.put("quizTestScoreSum", 0); row.put("quizTestResultCount", 0);
    assert503(() -> sources.metrics(null, null));
    client.responses.put(METRICS, Map.of("courses", List.of(metrics(), metrics()), "generatedAt", NOW));
    assert503(() -> sources.metrics(null, null));
    row = metrics(); row.put("courseId", "not-uuid");
    client.responses.put(METRICS, Map.of("courses", List.of(row), "generatedAt", NOW));
    assert503(() -> sources.metrics(null, null));
    row = metrics(); row.put("levelId", LEVEL.toString());
    client.responses.put(METRICS, Map.of("courses", List.of(row), "generatedAt", NOW));
    assert503(() -> sources.metrics(null, null));
    client.responses.put(METRICS, Map.of("courses", List.of(), "generatedAt", NOW));
    assertEquals(Map.of(), sources.metrics(null, null));
  }

  @Test void courseContextMustHaveRealLessonCountAndLevelReferences() {
    String path = "/internal/v1/courses/" + COURSE + "/context";
    var row = course(COURSE); client.responses.put(path, row);
    assertEquals(3, sources.courses(COURSE).getFirst().totalLessons());
    row.put("totalLessons", "3"); assert503(() -> sources.courses(COURSE));
    row.put("totalLessons", 3);
    row.put("levels", List.of(Map.of("levelId", LEVEL.toString(), "courseId", UUID.randomUUID().toString(), "name", "A1")));
    assert503(() -> sources.courses(COURSE));
  }

  @Test void onlyMissingRequestedCoursePreserves404OtherSourceFailuresAre503() {
    String path = "/internal/v1/courses/" + COURSE + "/context";
    client.failures.put(path, ApiError.missing());
    assertEquals(404, assertThrows(ApiError.class, () -> sources.courses(COURSE)).status);
    for (int status : List.of(401, 403, 404, 500, 503)) {
      var error = new ApiError(status, "SOURCE_ERROR", "private source detail");
      client.failures.put(METRICS, error);
      client.failures.put(coursePage(0), error);
      client.failures.put(cohortPage(0), error);
      assert503(() -> sources.metrics(null, null));
      assert503(() -> sources.courses(null));
      assert503(() -> sources.cohort(null, null));
    }
  }

  static void assert503(Runnable action) {
    var error = assertThrows(ApiError.class, action::run);
    assertEquals(503, error.status);
    assertFalse(error.getMessage().contains("private source detail"));
  }
}
