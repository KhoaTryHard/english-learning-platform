package vn.group7.progress;

import static org.junit.jupiter.api.Assertions.*;

import java.math.BigDecimal;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.context.junit.jupiter.SpringExtension;
import vn.group7.core.*;

@ExtendWith(SpringExtension.class)
@ContextConfiguration(classes = ProgressServiceTest.Config.class)
class StatisticsServiceTest {
  static final UUID COURSE = ProgressServiceTest.COURSE, LEVEL = ProgressServiceTest.LEVEL,
      USER = ProgressServiceTest.USER, OTHER_LEVEL = UUID.randomUUID(), SECOND = UUID.randomUUID();
  @Autowired JdbcTemplate db;
  @Autowired ProgressService progress;
  StatisticsService service;
  FakeSources sources;

  static class FakeSources extends StatisticsSources {
    List<Course> courses = List.of(new Course(COURSE, 3, Set.of(LEVEL, OTHER_LEVEL)));
    Cohort cohort = new Cohort(5, List.of(new Learner(USER, COURSE, OTHER_LEVEL),
        new Learner(SECOND, COURSE, OTHER_LEVEL)));
    Map<UUID, Metrics> metrics = Map.of(COURSE, new Metrics(
        Map.of("EXERCISE", 7L, "QUIZ", 2L, "TEST", 1L), new BigDecimal("100.014"), 3));

    FakeSources() { super(null, "", "", ""); }
    @Override public List<Course> courses(UUID c) { return courses; }
    @Override public Cohort cohort(UUID c, UUID l) { return cohort; }
    @Override public Map<UUID, Metrics> metrics(UUID c, UUID l) { return metrics; }
  }

  @BeforeEach
  void setup() {
    for (var table : List.of("processed_event", "learning_history", "lesson_completion", "course_progress", "learner_lock"))
      db.update("DELETE FROM " + table);
    sources = new FakeSources();
    service = new StatisticsService(db, sources,
        Clock.fixed(Instant.parse("2026-12-08T10:00:00Z"), ZoneOffset.UTC));
  }

  void complete(UUID learner, UUID lesson, UUID level, String completedAt) {
    var e = ProgressServiceTest.event("EXERCISE", lesson);
    var p = ProgressServiceTest.payload(e);
    p.put("userId", learner.toString());
    p.put("levelIdAtStart", level.toString());
    p.put("completedAt", completedAt);
    progress.consume(Json.text(e), learner.toString());
  }

  @SuppressWarnings("unchecked")
  static Map<String, Object> first(Map<String, Object> value) {
    return ((List<Map<String, Object>>) value.get("courses")).getFirst();
  }

  @Test
  void currentCohortIncludesZeroWhileCompletionCountUsesFirstSnapshot() {
    UUID lesson = UUID.randomUUID(), departed = UUID.randomUUID();
    complete(USER, lesson, LEVEL, "2026-11-01T08:00:00Z");
    complete(USER, lesson, OTHER_LEVEL, "2026-11-02T08:00:00Z"); // retake: no new completion
    complete(departed, UUID.randomUUID(), LEVEL, "2026-11-01T08:00:00Z");
    var response = service.statistics(COURSE, OTHER_LEVEL);
    var row = first(response);
    assertEquals(5L, response.get("totalLearners"));
    assertEquals(2, row.get("currentLearnerCount"));
    assertEquals(new BigDecimal("16.67"), row.get("averageProgressPercent")); // (1/3 + 0)/2
    assertEquals(0L, row.get("completedLessonCount")); // first snapshot remains LEVEL
    assertEquals(Map.of("EXERCISE", 7L, "QUIZ", 2L, "TEST", 1L), row.get("attemptCounts"));
    assertEquals(new BigDecimal("33.34"), row.get("averageQuizTestScorePercent"));
    sources.cohort = new StatisticsSources.Cohort(5, List.of());
    var historical = first(service.statistics(COURSE, LEVEL));
    assertEquals(2L, historical.get("completedLessonCount")); // departed learner still counted
    assertNull(historical.get("averageProgressPercent"));
    assertEquals(2, db.queryForObject("SELECT count(*) FROM lesson_completion", Integer.class));
  }

  @Test
  void averagesDivideOnceAndUseHalfUpWithoutRoundingEachLearnerOrResult() {
    var learners = new ArrayList<StatisticsSources.Learner>();
    for (int i = 0; i < 6; i++) learners.add(new StatisticsSources.Learner(UUID.randomUUID(), COURSE, LEVEL));
    complete(learners.getFirst().id(), UUID.randomUUID(), LEVEL, "2026-11-01T08:00:00Z");
    sources.cohort = new StatisticsSources.Cohort(6, learners);
    sources.metrics = Map.of(COURSE, new StatisticsSources.Metrics(
        Map.of("EXERCISE", 0L, "QUIZ", 1L, "TEST", 1L), new BigDecimal("2.01"), 2));
    var row = first(service.statistics(COURSE, null));
    assertEquals(new BigDecimal("5.56"), row.get("averageProgressPercent")); // rounded-per-user =>5.55
    assertEquals(new BigDecimal("1.01"), row.get("averageQuizTestScorePercent")); // HALF_UP tie
    assertEquals(1L, row.get("completedLessonCount"));
  }

  @Test
  void zeroResultHiddenAndEmptyCoursesAreIncludedWithNullDenominators() {
    UUID empty = UUID.randomUUID(), noCohort = UUID.randomUUID();
    sources.courses = List.of(new StatisticsSources.Course(COURSE, 3, Set.of(LEVEL, OTHER_LEVEL)),
        new StatisticsSources.Course(empty, 0, Set.of(LEVEL)),
        new StatisticsSources.Course(noCohort, 4, Set.of()));
    sources.metrics = Map.of();
    sources.cohort = new StatisticsSources.Cohort(5, List.of(
        new StatisticsSources.Learner(USER, COURSE, LEVEL),
        new StatisticsSources.Learner(SECOND, empty, LEVEL),
        new StatisticsSources.Learner(UUID.randomUUID(), null, null)));
    var response = service.statistics(null, null);
    var rows = (List<?>) response.get("courses");
    assertEquals(3, rows.size());
    assertEquals(new BigDecimal("0.00"), first(response).get("averageProgressPercent"));
    for (int i = 1; i < rows.size(); i++) assertNull(Json.obj(rows.get(i)).get("averageProgressPercent"));
    for (var item : rows) {
      var row = Json.obj(item);
      assertNull(row.get("averageQuizTestScorePercent"));
      assertNull(row.get("levelId"));
      assertEquals(0L, row.get("completedLessonCount"));
      assertEquals(StatisticsSources.Metrics.empty().attempts(), row.get("attemptCounts"));
    }
    assertEquals("EVENTUAL", response.get("syncState"));
    assertEquals("2026-12-08T10:00:00Z", response.get("generatedAt"));
  }

  @Test
  void invalidLevelAndInconsistentSourcesFailRatherThanInventMetrics() {
    assertEquals(400, assertThrows(ApiError.class, () -> service.statistics(null, LEVEL)).status);
    assertEquals(400, assertThrows(ApiError.class, () -> service.statistics(COURSE, UUID.randomUUID())).status);
    complete(USER, UUID.randomUUID(), LEVEL, "2026-11-01T08:00:00Z");
    sources.courses = List.of(new StatisticsSources.Course(COURSE, 0, Set.of(LEVEL, OTHER_LEVEL)));
    assertEquals(503, assertThrows(ApiError.class, () -> service.statistics(COURSE, null)).status);
    sources.courses = List.of();
    assertEquals(503, assertThrows(ApiError.class, () -> service.statistics(null, null)).status);
    sources.metrics = Map.of();
    sources.cohort = new StatisticsSources.Cohort(0, List.of());
    assertEquals(List.of(), service.statistics(null, null).get("courses"));
  }
}
