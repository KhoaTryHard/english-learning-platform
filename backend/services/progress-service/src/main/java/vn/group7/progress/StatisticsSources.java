package vn.group7.progress;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import vn.group7.core.*;

/** Validated owner API reads. No source database access or fallback metrics. */
@Component
public class StatisticsSources {
  private static final int PAGE_SIZE = 100;
  private final OwnerClient client;
  private final String user, content, assessment;

  public StatisticsSources(
      OwnerClient client,
      @Value("${platform.user-url}") String user,
      @Value("${platform.content-url}") String content,
      @Value("${platform.assessment-url}") String assessment) {
    this.client = client;
    this.user = user;
    this.content = content;
    this.assessment = assessment;
  }

  public record Course(UUID id, long totalLessons, Set<UUID> levels) {}
  public record Learner(UUID id, UUID course, UUID level) {}
  public record Cohort(long totalLearners, List<Learner> learners) {}
  public record Metrics(Map<String, Long> attempts, BigDecimal scoreSum, long resultCount) {
    public static Metrics empty() {
      return new Metrics(Map.of("EXERCISE", 0L, "QUIZ", 0L, "TEST", 0L), BigDecimal.ZERO, 0);
    }
  }

  public List<Course> courses(UUID course) {
    if (course != null) {
      var row = read(content, "/internal/v1/courses/" + course + "/context", "content", true);
      var parsed = course(row);
      require(course.equals(parsed.id()));
      return List.of(parsed);
    }
    return pages(content, "/internal/v1/courses/contexts", "content", false,
        StatisticsSources::course, Course::id).items();
  }

  public Cohort cohort(UUID course, UUID level) {
    var additional = new ArrayList<Learner>();
    var rows = pages(user, "/internal/v1/learners/cohort" + filters(course, level), "user", true,
        value -> {
          UUID userId = id(value.get("userId"));
          UUID c = nullableId(value.get("currentCourseId"));
          UUID l = nullableId(value.get("currentLevelId"));
          if (value.containsKey("otherCourses")) {
            fields(value, "userId", "currentCourseId", "currentLevelId", "otherCourses");
            require(course == null && level == null && c != null);
            object(value.get("otherCourses")).forEach((key, entry) -> {
              UUID other = id(key);
              require(!other.equals(c));
              additional.add(new Learner(userId, other, id(entry)));
            });
          } else fields(value, "userId", "currentCourseId", "currentLevelId");
          require((c == null) == (l == null));
          require(course == null || course.equals(c));
          require(level == null || level.equals(l));
          return new Learner(userId, c, l);
        }, Learner::id);
    require(rows.global() >= rows.total());
    if (course == null) require(rows.global() == rows.total());
    additional.addAll(rows.items());
    return new Cohort(rows.global(), List.copyOf(additional));
  }

  public Map<UUID, Metrics> metrics(UUID course, UUID level) {
    var value = read(assessment, "/internal/v1/statistics/assessment-results" + filters(course, level),
        "assessment", false);
    fields(value, "courses", "generatedAt");
    timestamp(value.get("generatedAt"));
    var result = new LinkedHashMap<UUID, Metrics>();
    for (var item : list(value.get("courses"))) {
      var row = object(item);
      fields(row, "courseId", "levelId", "attemptCounts", "quizTestScoreSum", "quizTestResultCount");
      UUID c = id(row.get("courseId")), l = nullableId(row.get("levelId"));
      require(course == null || course.equals(c));
      require(Objects.equals(level, l));
      var counts = object(row.get("attemptCounts"));
      fields(counts, "EXERCISE", "QUIZ", "TEST");
      var attempts = new LinkedHashMap<String, Long>();
      counts.forEach((type, count) -> attempts.put(type, count(count)));
      long n = count(row.get("quizTestResultCount"));
      require(BigDecimal.valueOf(attempts.get("QUIZ")).add(BigDecimal.valueOf(attempts.get("TEST")))
          .compareTo(BigDecimal.valueOf(n)) == 0);
      BigDecimal sum = number(row.get("quizTestScoreSum"));
      require(sum.signum() >= 0 && sum.compareTo(BigDecimal.valueOf(n).multiply(BigDecimal.valueOf(100))) <= 0);
      require(result.putIfAbsent(c, new Metrics(Map.copyOf(attempts), sum, n)) == null);
    }
    return result;
  }

  private record Pages<T>(List<T> items, long total, long global) {}

  private <T> Pages<T> pages(String base, String path, String owner, boolean cohort,
      Function<Map<String, Object>, T> parse, Function<T, UUID> identity) {
    var result = new ArrayList<T>();
    var seen = new HashSet<UUID>();
    long total = -1, global = -1;
    for (int page = 0; ; page++) {
      var value = read(base, path + (path.contains("?") ? "&" : "?")
          + "page=" + page + "&size=" + PAGE_SIZE, owner, false);
      if (cohort) fields(value, "items", "page", "size", "totalElements", "totalLearnersGlobal", "generatedAt");
      else fields(value, "items", "page", "size", "totalElements", "generatedAt");
      timestamp(value.get("generatedAt"));
      require(count(value.get("page")) == page && count(value.get("size")) == PAGE_SIZE);
      long current = count(value.get("totalElements"));
      if (page == 0) total = current;
      require(current == total);
      if (cohort) {
        long g = count(value.get("totalLearnersGlobal"));
        if (page == 0) global = g;
        require(g == global);
      }
      var items = list(value.get("items"));
      require(items.size() == Math.min(PAGE_SIZE, Math.max(0, total - (long) page * PAGE_SIZE)));
      for (var item : items) {
        T parsed = parse.apply(object(item));
        require(seen.add(identity.apply(parsed)));
        result.add(parsed);
      }
      if (result.size() == total) return new Pages<>(List.copyOf(result), total, global);
      require(page < Integer.MAX_VALUE);
    }
  }

  private Map<String, Object> read(String base, String path, String owner, boolean missingAllowed) {
    try {
      return client.get(base, path, owner);
    } catch (ApiError error) {
      if (missingAllowed && error.status == 404) throw error;
      throw ApiError.dependency();
    } catch (RuntimeException error) {
      throw ApiError.dependency();
    }
  }

  private static Course course(Map<String, Object> value) {
    fields(value, "courseId", "published", "totalLessons", "levels", "generatedAt");
    UUID course = id(value.get("courseId"));
    require(value.get("published") instanceof Boolean);
    timestamp(value.get("generatedAt"));
    var levels = new HashSet<UUID>();
    for (var item : list(value.get("levels"))) {
      var level = object(item);
      fields(level, "courseId", "levelId", "name");
      require(course.equals(id(level.get("courseId"))));
      require(level.get("name") instanceof String name && !name.isEmpty() && name.codePointCount(0, name.length()) <= 200);
      require(levels.add(id(level.get("levelId"))));
    }
    return new Course(course, count(value.get("totalLessons")), Set.copyOf(levels));
  }

  private static String filters(UUID course, UUID level) {
    return course == null ? "" : "?courseId=" + course + (level == null ? "" : "&levelId=" + level);
  }

  private static void fields(Map<String, Object> value, String... names) {
    require(value != null && value.keySet().equals(Set.of(names)));
  }

  @SuppressWarnings("unchecked")
  private static Map<String, Object> object(Object value) {
    require(value instanceof Map<?, ?>);
    return (Map<String, Object>) value;
  }

  private static List<?> list(Object value) {
    require(value instanceof List<?>);
    return (List<?>) value;
  }

  private static UUID nullableId(Object value) {
    return value == null ? null : id(value);
  }

  private static UUID id(Object value) {
    try {
      require(value instanceof String);
      return Input.id((String) value);
    } catch (RuntimeException error) {
      throw ApiError.dependency();
    }
  }

  private static void timestamp(Object value) {
    try {
      require(value instanceof String s && s.endsWith("Z"));
      Instant.parse((String) value);
    } catch (RuntimeException error) {
      throw ApiError.dependency();
    }
  }

  private static BigDecimal number(Object value) {
    try {
      require(value instanceof Number);
      return new BigDecimal(value.toString());
    } catch (RuntimeException error) {
      throw ApiError.dependency();
    }
  }

  private static long count(Object value) {
    try {
      long count = number(value).longValueExact();
      require(count >= 0);
      return count;
    } catch (RuntimeException error) {
      throw ApiError.dependency();
    }
  }

  private static void require(boolean valid) {
    if (!valid) throw ApiError.dependency();
  }
}
