package vn.group7.progress;

import java.util.Map;
import org.springframework.web.bind.annotation.*;
import vn.group7.core.Input;

@RestController
public class StatisticsController {
  private final StatisticsService service;

  public StatisticsController(StatisticsService service) {
    this.service = service;
  }

  @GetMapping("/api/v1/admin/statistics")
  public Map<String, Object> statistics(
      @RequestParam(required = false) String courseId,
      @RequestParam(required = false) String levelId) {
    return service.statistics(courseId == null ? null : Input.id(courseId),
        levelId == null ? null : Input.id(levelId));
  }
}
