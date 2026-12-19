# Assessment Service — Huy

Triển khai W5-02/#4 và Exercise thật #25: Question/readiness, Attempt, snapshot,
save/resume/submit/Result, deadline Quiz/Test và transactional Outbox.
Huy đã chọn PostgreSQL 17 trong phiên triển khai. Java 25/Spring Boot 4.0.8
khớp baseline backend Khoa. Checkpoint review28/11/2026 tại PR43
`6e263f972522584a9071d80b3c32ead276ec6606` đã gồm fix DB503 #44.
Khoa chấp nhận physical V1/JSON cho foundation; dictionary/ERD còn lại theo #20.

Service build độc lập. Đã bổ sung Outbox relay foundation; Progress consumer nằm
trong service Progress riêng. Adapter Kafka mặc định tắt; bật `KAFKA_ENABLED=true`
và cấu hình `KAFKA_BOOTSTRAP_SERVERS` khi broker sẵn sàng.

## Kiểm thử

Chạy từ thư mục service với JDK 25:

```powershell
.\mvnw.cmd -B verify
```

Mặc định dùng H2 PostgreSQL mode trong test; production không phụ thuộc H2.
Để chạy cùng bộ transaction/HTTP tests với PostgreSQL 17, tạo database test
riêng tên `assessment_test` trên localhost:

```powershell
$env:ASSESSMENT_TEST_DB_PASSWORD = '<test-password>'
.\mvnw.cmd -B verify '-Dassessment.test.jdbc-url=jdbc:postgresql://127.0.0.1:5543/assessment_test' '-Dassessment.test.db-user=assessment'
```

Các test xóa dữ liệu trong bảng Assessment của database test trước mỗi case.
Không trỏ vào database đang sử dụng. Flyway V1 chạy thật. Owner APIs là stub;
`AssessmentApplicationTest` kiểm tra Spring Boot/Flyway riêng bằng H2.

## Chạy local

Chuẩn bị PostgreSQL 17/database `assessment_db`, User và Content của Khoa.
Tạo key riêng cho Assessment:

```powershell
java scripts/GenerateKey.java .secrets
```

Chuyển **assessment.public.pem** cho Khoa để User/Content tin caller `assessment`.
Nhận public key `api` từ Khoa, đặt trong thư mục public keys. Không chuyển
private key cho service khác hoặc commit `.secrets`.

```powershell
$env:DB_URL = 'jdbc:postgresql://localhost:5543/assessment_db'
$env:DB_USER = 'assessment'
$env:DB_PASSWORD = '<local-password>'
$env:PLATFORM_KEYS = '<absolute-path-to-public-keys>'
$env:PRIVATE_KEY_FILE = (Resolve-Path .secrets/assessment.private.pem).Path
$env:USER_URL = 'http://localhost:8081'
$env:CONTENT_URL = 'http://localhost:8082'
.\mvnw.cmd -B spring-boot:run
```

Port mặc định `8090`, health `GET /actuator/health`. Flyway tự migrate database
của service khi khởi động. Không dùng auto-DDL hoặc truy cập database khác.

## Docker Compose độc lập

Copy `.env.example` thành `.env`, điền password và đường dẫn keys local.
`PUBLIC_KEYS_DIR` chỉ chứa public keys; `PRIVATE_KEY_FILE` là key của Assessment.

```powershell
docker compose config
docker compose up --build -d
docker compose logs assessment
docker compose stop
```

Database/service chỉ publish port trên `127.0.0.1`. Volume `assessment_data`
giữ dữ liệu khi stop. Trên Docker Desktop, User/Content ở host được truy cập qua
`host.docker.internal`. Khi ghép Compose chung, thay bằng DNS các service tương
ứng và để Gateway gọi `http://assessment:8090`.

## Seed qua Gateway

Seed User/Course/Level/Module/Lesson tại owner trước. Lesson có thể còn draft;
Admin cấu hình Exercise xong mới publish Lesson qua Content.

Qua Gateway với phiên ADMIN và CSRF hợp lệ:

1. `POST /api/v1/admin/assessments` với JSON dưới đây, thay UUID bằng dữ liệu thật.
2. Lưu `assessmentId`; `POST /api/v1/admin/assessments/{assessmentId}/questions`
   với JSON Question dưới đây. Lưu `questionId` từ response.
3. `PATCH /api/v1/admin/assessments/{assessmentId}` với `{"ready":true}`.
4. Khoa gọi readiness bằng service identity `content`, rồi publish Lesson.
5. Learner có setup đúng Course/Level, start với `Idempotency-Key` UUID mới,
   save answers, chờ ACK rồi submit không body.

AssessmentCreate:

```json
{"type":"EXERCISE","courseId":"<Course UUID>","lessonId":"<Lesson UUID>","title":"Exercise demo","timeLimitSeconds":null}
```

QuestionWrite:

```json
{"questionType":"TRUE_FALSE","content":"False is a valid answer","points":2,"correctAnswer":false}
```

AnswersWrite (kết quả demo là 100%):

```json
{"answers":[{"questionId":"<Question UUID>","questionType":"TRUE_FALSE","value":false}]}
```

Không seed bằng ghi SQL sang User/Content. Kiểm tra danh sách Admin trước khi
seed lại để tránh tạo trùng Exercise. Mapping V1 có một Exercise cho mỗi Lesson.

## API đã triển khai

- Admin: list/create/get/patch Assessment; create/replace Question.
- Learner: list/get Assessment, get Lesson Exercise.
- Start attempt, get/resume attempt, PUT toàn bộ answers, submit.
- Get Result, list own Attempts/Results với paging/filter theo approved API.
- Internal readiness: `GET /internal/v1/lessons/{lessonId}/exercise-readiness`, caller `content`.
- Internal Statistics: `GET /internal/v1/statistics/assessment-results`, caller `progress`;
  mọi Result theo Course/Level snapshot, gồm retake/TIMEOUT. Tỷ lệ điểm dùng
  phân số chính xác, rồi chuyển tổng thành decimal đủ precision để Progress làm tròn DTO
  hai chữ số đúng ngưỡng; không cộng scorePercent đã làm tròn.

Ngoài health, các route cần signed service JWT. Public owner routes cần thêm
`X-Gateway-Principal`, kiểm audience/method/path/role/session ID. Gateway/User
xác minh JWT cookie và CSRF trước khi ký assertion; browser không gọi owner
trực tiếp. Không có profile bỏ qua authentication.

Adapter sử dụng cơ chế bàn giao của Khoa. Internal auth0.1.1 đã được baseline tại
#42: session validation bắt buộc token+requestMethod, unsafe methods có CSRF;
User/Gateway đổi và rollback theo cặp. Publicv0.1 và bản frozen internalv0.1 được
giữ nguyên. Xem `docs/contracts/internal-auth-decision-2026-11-01.md`.

## Consistency và bàn giao

- Start key giữ theo user/operation/request cùng vòng đời attempt; retry giữ
  attempt, retake dùng key mới.
- Snapshot giữ question/key/points/time/Course/Level; Learner không nhận answer
  key. Sửa Question không đổi attempt cũ.
- Exercise không timer; Quiz/Test dùng server deadline. Finalizer chạy định kỳ,
  GET/save/submit cũng kiểm tra hết hạn; resume không reset deadline.
- Save thay toàn bộ answers; client serialize saves và chờ ACK. Contract chưa
  có revision để chống stale writes giữa nhiều tab.
- Submit/finalizer khóa cùng submission; Result unique submission. Result,
  Outbox và trạng thái submission commit trong cùng transaction.
- Outbox topic `assessment.completed.v1`, key=userId. V2 thêm claim_token/claim_until.
  Relay claim từng event trong transaction ngắn với SKIP LOCKED, lease 60 giây;
  publish ngoài transaction, chờ ACK tối đa 10 giây, rồi mark SENT với đúng token.
  Lỗi gửi/mark giữ PENDING và tăng retry count; crash để lease hết hạn rồi replay
  cùng eventId/key/payload. Kafka tắt thì event tiếp tục PENDING.
- Relay có DB/publisher tests; broker E2E thuộc #30/#34. Gateway/readiness/DB503
  HOST integration có checkpoint riêng trong bàn giao hiện hành; không suy thành
  Kafka E2E hoặc Docker deployment.
- JSON lưu dạng TEXT; xem `docs/architecture/assessment-data-mapping.md` trong
  repository để review mapping với W3-03.

Lưu command/SHA/environment/result khi chạy thủ công. Peer review và tích hợp
Gateway/User/Content thật được theo dõi riêng ở #4/#20/#25/#42.

Final implementation by Khoa, 08/12/2026: Idempotency-Key giữ cùng vòng đời Attempt.
Save full replacement; giữa nhiều tab, lần lưu được server chấp nhận sau cùng thắng.
Submit/expiry cùng khóa submission. Test probes chỉ bật bằng FINAL_TEST_FAULTS=1
và FINAL_TEST_FAULT_DIR trong overlay TEST; mặc định tắt.
Kết quả nghiệm thu hiện hành: [verification](../../../docs/verification.md).
