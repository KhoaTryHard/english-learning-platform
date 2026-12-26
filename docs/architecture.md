# Kiến trúc MVP — đăng ký theo khóa v0.3

Canonical, owner Khoa; phạm vi runtime demo local. Kết quả theo [verification](verification.md), giao diện theo [public v0.3](../contracts/http/public-v0.3.yaml) và [internal v0.3](contracts/internal-v0.3.yaml).

```mermaid
flowchart LR
 Browser[React Vite build trong Nginx] --> Gateway
 Gateway --> User
 Gateway --> Content
 Gateway --> Assessment
 Gateway --> Progress
 User --> UserDB[(user_db)]
 Content --> ContentDB[(content_db)]
 Assessment --> AssessmentDB[(assessment_db)]
 Progress --> ProgressDB[(progress_db)]
 Assessment -->|transactional Outbox| Kafka
 Kafka -->|AssessmentCompleted v2, replay v1| Progress
 Progress -->|đăng ký theo khóa| User
 Progress -->|Course và denominator| Content
 Progress -->|tổng Result snapshot| Assessment
```

Năm ứng dụng Java25/Spring Boot4.0.8 và bốn PostgreSQL17 tách biệt. Gateway không có business DB. Service chỉ truy cập database của mình; external UUID không tạo FK xuyên database. Root Maven chỉ build User/Content/Gateway; Assessment và Progress build độc lập.

Gateway kiểm JWT cookie, session/revocation/BLOCKED và CSRF trước khi ký principal assertion ràng buộc audience/method/path/role. Internal APIs yêu cầu service JWT RS256 và caller allowlist. Private key chỉ mount vào service sở hữu. Demo cơ bản chạy trên 5173, bản TOEIC chạy trên 5174. Mỗi bộ dịch vụ dùng origin riêng.

Result, trạng thái Attempt và Outbox commit cùng transaction. Relay claim từng event bằng transaction ngắn, lease60 giây và token; gửi Kafka ngoài transaction rồi mark SENT sau ACK. Crash giữa publish và mark có thể phát lại cùng eventId/key/payload. Progress commit ProcessedEvent/History/Completion/projection trước ACK; duplicate là no-op, payload conflict đi DLT. Retry consumer1/5/30 giây; replay theo runbook và giữ nguyên event.

Exercise0 điểm vẫn complete sau Result hợp lệ; retake thêm History nhưng không nhân Completion. Quiz/Test không complete Lesson. Snapshot giữ Question/key/points/Course/deadline; resume không cấp lại thời gian. Save full replacement; giữa tab, lần save server chấp nhận sau cùng thắng. Submit/expiry dùng cùng khóa submission; Idempotency-Key giữ cùng vòng đời Attempt.

Statistics do Progress sở hữu, tổng hợp owner APIs. Global learner count gồm BLOCKED/chưa setup; mỗi khóa tính tất cả người đã đăng ký kể cả khi đang xem khóa khác; denominator gồm draft/hidden Lessons; completion và Results giữ snapshot lịch sử. Assessment cộng phân số điểm chính xác trước khi xuất tổng decimal đủ precision; Progress chỉ làm tròn DTO hai chữ số. Thiếu mẫu số trả null; nguồn bắt buộc lỗi hoặc response không hợp lệ trả503. generatedAt không phải transaction snapshot phân tán; syncState EVENTUAL.

Frontend demo MSW có nhãn riêng; Docker final phục vụ production build gọi API thật. Trạng thái flashcard trong sessionStorage tách theo userId, không phải mastery đồng bộ backend. Admin lọc thống kê theo khóa học.

Chi tiết mapping tại [Assessment](architecture/assessment-data-mapping.md), [Progress](architecture/progress-data-mapping.md), [data dictionary](database.md) và [runbook](runbooks/khoa-local-demo.md). Test probes chỉ bật trong overlay TEST; demo bình thường tắt probes. Peer review/merge và xác nhận đóng hồ sơ nhóm là trạng thái riêng với kết quả kiểm thử kỹ thuật.
