# Đối chiếu dữ liệu triển khai — 18/12/2026

Phạm vi #20; owner Huy, reviewer Khoa. Bản đối chiếu kỹ thuật được Codex chuẩn bị từ migrations hiện hành, đã bổ sung vào mục 11 của W3-03 trên Drive, chưa thay thế xác nhận của hai thành viên. Không thay public API v0.1/internal v0.1.1/event v1, không sửa migration đã áp dụng.

## Quyền sở hữu và ánh xạ

| Owner/database | Mô hình logic → vật lý và ràng buộc |
|---|---|
| User / PostgreSQL 17 | Profile.fullName có thể null; không giữ giả định display_name bắt buộc từ dictionary cũ. User sở hữu tài khoản, setup, session/revocation; Course/Level là external references |
| Content / PostgreSQL 17 | Course → course; Module → course_module; Lesson → lesson. nameNormalized/titleNormalized → name_normalized/title_normalized. Mỗi child có một parent; parent được có 0..* child |
| Content Vocabulary | wordNormalized/meaningNormalized → word_normalized/meaning_normalized; unique(lesson_id,word_normalized,meaning_normalized), không chỉ lesson+word. user_vocabulary unique(user_id,vocabulary_id); user_id không có FK sang User |
| Content LearningContent | learning_content: GRAMMAR/READING cần text; LISTENING cần HTTPS resource_url. Module, Lesson, Vocabulary, LearningContent có published; visibility phụ thuộc parent |
| Assessment / PostgreSQL 17 | Question/Option/answer key → question.definition TEXT JSON. Saved answers → submission.answers TEXT JSON; snapshot → submission.snapshot TEXT JSON. Không có bảng option/answer riêng như logical ERD |
| Assessment Attempt/Result | submission unique(user_id,idempotency_key); result unique(submission_id). Exercise có lessonId và không timer; Quiz/Test có timer, lessonId có thể null. Result payload giữ snapshot; User/Content IDs là external references |
| Assessment Outbox | Result, submission transition và outbox_event cùng transaction. V2 thêm claim_token/claim_until/index cho lease; publish ngoài transaction, mark SENT theo fencing token |
| Progress / PostgreSQL 17 | processed_event PK(event_id); learning_history unique(submission_id), unique(result_id); lesson_completion PK(user_id,lesson_id); course_progress PK(user_id,course_id). Không FK xuyên database |

JSON được validate ở tầng ứng dụng; không mô tả thành schema SQL normalized đã triển khai. Progress lưu NUMERIC cho earned/max, max>0 và 0<=earned<=max. History giữ Course/Level tại start; Completion giữ lần hoàn thành sớm nhất. Retake tạo History nhưng không tăng Completion; Quiz/Test không hoàn thành Lesson.

Progress count là projection; denominator lấy từ Content owner API, gồm persisted Lessons kể cả unpublish. Không có denominator trả null; nguồn bắt buộc lỗi trả 503. Statistics thuộc Progress và đọc User/Content/Assessment qua API, không query chéo database.

## ERD vật lý: Content

```mermaid
erDiagram
  course ||--o{ level : contains
  course ||--o{ course_module : contains
  course_module ||--o{ lesson : contains
  lesson ||--o{ vocabulary : contains
  lesson ||--o{ learning_content : contains
  vocabulary ||--o{ user_vocabulary : saved_as
```

Mỗi cạnh là FK nội bộ Content. user_vocabulary.user_id tham chiếu logic User API, không phải FK. Lesson có thể chưa có Vocabulary/LearningContent trong giai đoạn nháp; không vẽ cardinality 1..* bắt buộc.

## ERD vật lý: Assessment

```mermaid
erDiagram
  assessment ||--o| exercise_lesson : exercise_binding
  assessment ||--o{ question : contains
  assessment ||--o{ submission : attempted
  submission ||--o| result : produces
  submission ||--o| outbox_event : emits
```

exercise_lesson.lesson_id là external Content ID. Các quan hệ source giữa Progress và Assessment là event payload, không phải FK. Progress ghi ProcessedEvent + History + Completion/count atomic trước ACK Kafka.

## Bằng chứng và review

- Schema: `backend/services/*/src/main/resources/db/migration`; Assessment V1+V2, ba service còn lại V1.
- Mapping chi tiết: [Assessment](assessment-data-mapping.md), [Progress](progress-data-mapping.md).
- Runtime lịch sử: [verification 10/12](../verification.md), gồm PostgreSQL 17 thật và restore cùng cluster trên DB TEST riêng.
- Huy: xác nhận dictionary/DTO/constraints và semantics consumer/Statistics — **PENDING**.
- Khoa: xác nhận owner APIs, cardinality Content và ranh giới database — **PENDING**.
- W3-03 đã cập nhật trên Drive ngày 18/12, có backup và hash đối chiếu: [receipt](../delivery/w3-03-closeout-receipt.json). Hưng xác nhận hồ sơ và ghi ngày review thật — **PENDING**.
