# Progress Service — Huy, W5-02

Foundation BE-P1/P2/K2 cho #4/#16/#17: History, Completion, Progress/Dashboard APIs,
ProcessedEvent và Kafka consumer idempotent. PostgreSQL 17 triển khai theo hướng
Assessment. Khoa chấp nhận PostgreSQL17/physical V1/count projection cho foundation
ngày28/11/2026; dictionary/ERD/cross-review còn lại giữ tại #20.
Java25/Spring Boot4.0.8, internal auth0.1.1; publicv0.1 giữ nguyên.

## Build và test độc lập

```powershell
.\mvnw.cmd -B verify
```

Mặc định test dùng H2 PostgreSQL mode. Để chạy transaction/HTTP/listener tests
trên PostgreSQL thật, tạo database test riêng tên `progress_test` trên localhost:

```powershell
$env:PROGRESS_TEST_DB_PASSWORD = '<test-password>'
.\mvnw.cmd -B verify '-Dprogress.test.jdbc-url=jdbc:postgresql://127.0.0.1:5544/progress_test' '-Dprogress.test.db-user=progress'
```

Các test xóa dữ liệu trong bảng Progress của database test trước mỗi case;
không trỏ vào database sử dụng. Boot/wiring tests dùng H2 riêng. Kafka record,
ACK và owner sources trong test là test doubles, không phải broker/Gateway LIVE.

## Chạy local

Chuẩn bị database `progress_db` của riêng Progress. Tạo key chỉ cho service này:

```powershell
java scripts/GenerateKey.java .secrets
```

Chuyển `progress.public.pem` cho Khoa; nhận `api.public.pem` của Gateway.
Chỉ mount public keys và private key của chính Progress. User/Content phải cho
phép caller `progress` đọc setup/Course context theo approved internal API.

```powershell
$env:DB_URL = 'jdbc:postgresql://localhost:5544/progress_db'
$env:DB_USER = 'progress'
$env:DB_PASSWORD = '<local-password>'
$env:PLATFORM_KEYS = '<absolute-public-key-directory>'
$env:PRIVATE_KEY_FILE = (Resolve-Path .secrets/progress.private.pem).Path
$env:USER_URL = 'http://localhost:8081'
$env:CONTENT_URL = 'http://localhost:8082'
$env:ASSESSMENT_URL = 'http://localhost:8090'
.\mvnw.cmd -B spring-boot:run
```

Port mặc định 8091; health `/actuator/health`; Flyway tự migrate Progress DB.
Kafka mặc định tắt. Để consume thật, bật `KAFKA_ENABLED=true` và đặt
`KAFKA_BOOTSTRAP_SERVERS` theo [hướng dẫn broker](../../../infra/kafka/README.md).

Docker: copy `.env.example` thành `.env`, điền password/keys rồi chạy
`docker compose up --build -d`. Stop giữ volume `progress_data`.

## API theo approved v0.1

- `GET /api/v1/me/progress?courseId=<UUID>`: denominator từ Content gồm tất cả
  persisted Lessons, không chỉ published. Course rỗng trả null; source lỗi 503.
- `GET /api/v1/me/history?page=0&size=20&courseId=<UUID>&type=EXERCISE`: lọc tùy
  chọn, chỉ lịch sử principal, completedAt giảm dần + historyId ổn định.
- `GET /api/v1/me/dashboard`: User setup + own Progress + tối đa 5 recentHistory;
  chưa setup thì progress=null. Không thêm Goal/recommendation.
- `GET /api/v1/admin/statistics?courseId=<UUID>&levelId=<UUID>`: chỉ ADMIN qua
  signed Gateway assertion. Hai filter tùy chọn; Level cần Course và thuộc Course
  (400), Course UUID hợp lệ không tồn tại trả 404.

Statistics đọc signed owner APIs User cohort và Content contexts đủ mọi trang
(size100), gồm BLOCKED/chưa setup và Course/Lesson ẩn. `totalLearners` dùng global
count nguồn, độc lập filter. Current cohort dùng setup hiện tại; average progress
gồm người chưa hoàn thành, denominator là mọi Lesson của Course. Completion count
dùng unique first-completion Course/Level snapshot, không đổi khi Learner đổi setup.
Attempt counts và Quiz/Test score sum/count lấy từ Assessment
`GET /internal/v1/statistics/assessment-results`, gồm retake/TIMEOUT theo snapshot
lúc start. Mỗi Course nguồn trả một dòng (levelId là filter hoặc null); Course
không Result được bổ sung từ Content với counts0 và score average null.
Hai average chỉ làm tròn HALF_UP hai chữ số ở DTO; thiếu cohort/Lesson hoặc không
Quiz/Test Result trả null. Owner HTTP giữ decimal precision. Lỗi/malformed nguồn,
trang trùng/thiếu hoặc đổi tổng trả503, không trả số0 thay thế. Chỉ đọc DB Progress.
`generatedAt` là thời gian response; EVENTUAL không chứng minh snapshot nguyên tử
giữa nhiều service/trang. Biến `platform.assessment-url` lấy `ASSESSMENT_URL`, mặc
định `http://localhost:8090`; parent stack cần truyền URL container tương ứng.
TokenCodec đã cho phép audience assessment; Assessment cần tin public key Progress.

Kiểm thử Statistics tập trung (JDK25, chạy tuần tự khi đủ RAM):

```powershell
.\mvnw.cmd -B '-Dtest=StatisticsServiceTest,StatisticsSourcesTest,StatisticsHttpTest,StatisticsOwnerHttpTest' test
```

Aggregation/consumer fixtures dùng DB test riêng như trên; owner responses là test
doubles. Signed HTTP test không thay LIVE Assessment/User/Content acceptance.
Checkpoint lịch sử 08/12/2026: 14 test Statistics PASS; toàn service `verify` 40 tests PASS,
0 failure/error/skip trên H2/JDK25. Log local `statistics-focused.log` và
`statistics-regression.log`; scope/hash/command tại
`evidence/statistics-2026-12-08.json`. LIVE/PostgreSQL acceptance cần parent chạy
trên stack tích hợp có AssessmentMetrics và wiring ASSESSMENT_URL.

Owner routes yêu cầu signed service JWT của Gateway và assertion audience
progress/method/path/role/session. Không có HTTP endpoint nhận event hoặc tự seed
History. Dữ liệu projection chỉ tạo từ AssessmentCompleted hợp lệ.

## Consumer/consistency

Schema máy đọc là bản sao approved event giữ nguyên bytes. Validator bổ sung
UUID/time/UTC, key=userId, earned<=max và immutable references trong projection.
Assessment chịu trách nhiệm xác minh nguồn Course/Level/Lesson khi start; broker
ACL là boundary tin cậy producer, không dùng schema như bằng chứng nguồn tồn tại.

ProcessedEvent + History + Exercise-only Completion + count projection commit
cùng transaction, rồi mới ACK Kafka. EventId trùng cùng payload là no-op;
submission trùng cùng payload không nhân History. Payload conflict rollback.
Retake có History mới, Completion vẫn unique(userId,lessonId). Quiz/Test không
complete Lesson; Exercise điểm 0 vẫn complete.

Event đến lệch thứ tự giữ first completion sớm nhất theo completedAt, tie-break
submissionId. Thay setup không gán lại snapshots cũ. Consumer retry 1/5/30 giây,
DLT/replay giữ eventId/key/payload. Gửi DLT lỗi thì không commit offset.

Broker E2E đầy đủ tiếp tục #30/#34; source/Progress có evidence từng phần trong
`docs/handoffs/khoa-consumer-acceptance-2026-11-09.md`, không thay consumer acceptance.
Statistics có implementation và test tập trung; consumer acceptance/six-metric LIVE
và repair/reconciliation vẫn cần đối chiếu bằng chứng riêng. Xem
`docs/architecture/progress-data-mapping.md` trong repository để review W3-03.

Bản tích hợp 10/12/2026: Statistics dùng owner APIs thật, phân trang đủ, tổng điểm exact fraction và làm tròn HALF_UP cuối cùng; lỗi mở transaction DB trả 503. Nghiệm thu tổng, broker crash/DLT/replay và PostgreSQL test theo [verification hiện hành](../../../docs/verification.md). Các giới hạn LIVE nêu trong checkpoint cũ ở trên chỉ áp dụng đúng lượt lịch sử đó.
