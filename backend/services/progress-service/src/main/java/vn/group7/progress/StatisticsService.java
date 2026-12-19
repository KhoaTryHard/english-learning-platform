package vn.group7.progress;

import java.math.*;
import java.util.*;
import java.time.Clock;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.group7.core.*;

@Service
public class StatisticsService {
  private final JdbcTemplate db;
  private final StatisticsSources sources;
  private final Clock clock;

  public StatisticsService(JdbcTemplate db, StatisticsSources sources, Clock clock) {
    this.db = db;
    this.sources = sources;
    this.clock = clock;
  }

  @Transactional(readOnly = true)
  public Map<String, Object> statistics(UUID course, UUID level) {
    if (level != null && course == null) throw ApiError.bad("levelId", "courseId is required");
    var courses = sources.courses(course);
    if (level != null && !courses.getFirst().levels().contains(level))
      throw ApiError.bad("levelId", "Level must belong to Course");
    var cohort = sources.cohort(course, level);
    var metrics = sources.metrics(course, level);
    var byCourse = new HashMap<UUID, StatisticsSources.Course>();
    courses.forEach(c -> byCourse.put(c.id(), c));
    if (!byCourse.keySet().containsAll(metrics.keySet())) throw ApiError.dependency();
    var learners = new HashMap<UUID, Set<UUID>>();
    for (var learner : cohort.learners()) {
      if (learner.course() == null) continue;
      var context = byCourse.get(learner.course());
      if (context == null || !context.levels().contains(learner.level())) throw ApiError.dependency();
      learners.computeIfAbsent(learner.course(), ignored -> new HashSet<>()).add(learner.id());
    }
    var rows = new ArrayList<Map<String, Object>>();
    for (var context : courses) {
      var current = learners.getOrDefault(context.id(), Set.of());
      var completedByUser = new HashMap<UUID, Long>();
      long completed = 0;
      for (var row : db.queryForList(
          "SELECT user_id,level_id_at_first_completion,count(*) AS completion_count FROM lesson_completion"
              + " WHERE course_id=? GROUP BY user_id,level_id_at_first_completion", context.id())) {
        long count = ((Number) row.get("completion_count")).longValue();
        UUID user = (UUID) row.get("user_id");
        completedByUser.merge(user, count, Math::addExact);
        if (level == null || level.equals(row.get("level_id_at_first_completion")))
          completed = Math.addExact(completed, count);
      }
      if (completedByUser.values().stream().anyMatch(n -> n > context.totalLessons()))
        throw ApiError.dependency();
      BigDecimal progress = null;
      if (!current.isEmpty() && context.totalLessons() > 0) {
        BigDecimal sum = current.stream().map(u -> BigDecimal.valueOf(completedByUser.getOrDefault(u, 0L)))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        // Same Course denominator for every cohort member; divide once, without per-user rounding.
        progress = sum.multiply(BigDecimal.valueOf(100)).divide(
            BigDecimal.valueOf(context.totalLessons()).multiply(BigDecimal.valueOf(current.size())),
            2, RoundingMode.HALF_UP);
      }
      var result = metrics.getOrDefault(context.id(), StatisticsSources.Metrics.empty());
      BigDecimal score = result.resultCount() == 0 ? null : result.scoreSum()
          .divide(BigDecimal.valueOf(result.resultCount()), 2, RoundingMode.HALF_UP);
      rows.add(Json.nullable("courseId", context.id().toString(), "levelId", level == null ? null : level.toString(),
          "currentLearnerCount", current.size(), "averageProgressPercent", progress,
          "completedLessonCount", completed, "attemptCounts", result.attempts(),
          "averageQuizTestScorePercent", score));
    }
    return Map.of("totalLearners", cohort.totalLearners(), "courses", rows,
        "generatedAt", clock.instant().toString(), "syncState", "EVENTUAL");
  }
}
