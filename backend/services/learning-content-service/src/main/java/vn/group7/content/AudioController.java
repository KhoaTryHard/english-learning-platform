package vn.group7.content;

import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import java.util.regex.Pattern;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import vn.group7.core.*;

/** Admin audio upload (stored in content_db) and learner playback of stored audio. */
@RestController
public class AudioController {
  static final String PREFIX = "/api/v1/media/audio/";
  static final int MAX_BYTES = 5 * 1024 * 1024;
  static final Pattern INTERNAL =
      Pattern.compile(
          "^/api/v1/media/audio/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");
  private final Db db;

  public AudioController(Db d) {
    db = d;
  }

  static boolean isWav(byte[] b) {
    return b.length > 12
        && b[0] == 'R'
        && b[1] == 'I'
        && b[2] == 'F'
        && b[3] == 'F'
        && b[8] == 'W'
        && b[9] == 'A'
        && b[10] == 'V'
        && b[11] == 'E';
  }

  static boolean isMp3(byte[] b) {
    if (b.length < 4) return false;
    if (b[0] == 'I' && b[1] == 'D' && b[2] == '3') return true;
    return (b[0] & 0xFF) == 0xFF && (b[1] & 0xE0) == 0xE0;
  }

  @PostMapping(value = "/api/v1/admin/media/audio", consumes = "multipart/form-data")
  ResponseEntity<?> upload(@RequestParam MultipartFile file) {
    String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().trim();
    String lower = name.toLowerCase(Locale.ROOT);
    boolean wavName = lower.endsWith(".wav"), mp3Name = lower.endsWith(".mp3");
    if (!wavName && !mp3Name)
      throw new ApiError(415, "UNSUPPORTED_FILE_TYPE", "Chỉ hỗ trợ file .mp3 hoặc .wav");
    if (file.isEmpty() || file.getSize() > MAX_BYTES)
      throw new ApiError(413, "FILE_TOO_LARGE", "File âm thanh phải có dữ liệu và tối đa 5 MiB");
    byte[] data;
    try {
      data = file.getBytes();
    } catch (java.io.IOException e) {
      throw ApiError.bad("file", "Không thể đọc file");
    }
    // File name and Content-Type are client-controlled; verify the real container signature.
    if (wavName ? !isWav(data) : !isMp3(data))
      throw new ApiError(415, "UNSUPPORTED_FILE_TYPE", "Nội dung file không đúng định dạng âm thanh");
    if (name.length() > 200) name = name.substring(name.length() - 200);
    UUID id = UUID.randomUUID();
    db.run(
        "INSERT INTO audio_file(audio_id,file_name,content_type,size_bytes,data) VALUES(?,?,?,?,?)",
        id,
        name,
        wavName ? "audio/wav" : "audio/mpeg",
        data.length,
        data);
    return ResponseEntity.status(201)
        .body(
            Json.nullable(
                "audioId", id.toString(), "url", PREFIX + id, "fileName", name, "size", data.length));
  }

  @GetMapping("/api/v1/media/audio/{audioId}")
  ResponseEntity<byte[]> play(HttpServletRequest request, @PathVariable String audioId) {
    var principal = Principal.get(request);
    // Resolve visibility on every request, including after an ancestor is unpublished.
    var row = db.one("""
        SELECT a.content_type, a.data FROM audio_file a
        WHERE a.audio_id=? AND (? OR EXISTS (
          SELECT 1 FROM learning_content lc
          JOIN lesson l USING (lesson_id)
          JOIN course_module m USING (module_id)
          JOIN course c USING (course_id)
          WHERE lc.type='LISTENING' AND lc.resource_url=? || a.audio_id::text
            AND lc.published AND l.published AND m.published AND c.published
        ))
        """, Input.id(audioId), "ADMIN".equals(principal.role()), PREFIX);
    return ResponseEntity.ok()
        .cacheControl(CacheControl.noStore())
        .contentType(MediaType.parseMediaType((String) row.get("content_type")))
        .body((byte[]) row.get("data"));
  }
}
