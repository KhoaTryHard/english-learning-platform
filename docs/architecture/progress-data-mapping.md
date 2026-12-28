# Progress foundation: data mapping và kiến trúc W5-02

## Phiên bản v0.3

Progress V2 giữ lịch sử theo khóa tại thời điểm làm bài. Chuyển khóa ưu tiên không thay đổi dữ liệu này. Thống kê dùng danh sách người đã đăng ký từng khóa, kể cả người có tiến độ bằng 0. Khi đọc lại sự kiện v1, giữ định danh và kiểm tra trùng. Xem [ERD](../erd.md).

## Mốc triển khai trước v0.3

Owner: Huy; #4/#16/#17/#20, các lát đầy đủ #30/#34/#35. Triển khai PostgreSQL 17
cho Progress, database/credentials/migration riêng, cùng hướng công nghệ Assessment.
Khoa chấp nhận physical V1/count projection cho foundation ngày28/11/2026;
dictionary/ERD/cross-review còn lại giữ ở #20. Không ghi quyết định Khoa thành
review hoặc approval của Huy.

| Logical W3-03 | Physical V1 |
|---|---|
| ProcessedEvent | `processed_event`: event_id PK, submission_id, payload_hash, processed_at |
| LearningHistory | `learning_history`: history UUID, owner, assessment/type, submission/result, Course snapshot, lesson nullable, points/time |
| LessonCompletion | `lesson_completion`: PK(user_id,lesson_id), immutable course, first submission/time |
| CourseProgress | `course_progress`: PK(user_id,course_id), completed_lessons, updated_at |
| Consumer lock | `learner_lock`: per-user lock trong Progress DB |

History có UNIQUE submission_id và result_id; Completion unique user+lesson.
NUMERIC giữ điểm thập phân; CHECK bảo vệ earned>=0, max>0, earned<=max.
Các ID nguồn đều external refs; không FK/join/transaction xuyên service.

Consumer kiểm schema v1 và v2, UUID/time/UTC, Kafka key=userId và điểm. Event trùng cùng
payload là no-op; eventId mới/cùng submission cùng payload không nhân History.
Payload conflict không ghi đè; rollback và chuyển retry/DLT theo phân loại lỗi.
ProcessedEvent + History + Completion + count projection commit trước Kafka ACK.

Retake tạo History mới, không nhân Completion. Quiz/Test không tạo Completion.
Event đến lệch thứ tự giữ snapshot của lần hoàn thành sớm nhất theo completedAt,
tie-break bằng submissionId. Thay current setup không gán lại Course lịch sử.

CourseProgress trong DB chỉ giữ count projection, không nhân bản denominator
sống của Content. API lấy tổng tất cả persisted Lessons qua Content owner API,
kể cả unpublish; Course rỗng trả null, nguồn lỗi trả 503. Count lớn hơn denominator
được coi là inconsistency cần repair, không clamp hoặc bịa phần trăm.

Dashboard lấy setup qua User owner API và History của principal. Có tối đa 5
recentHistory; chưa setup thì progress=null, giữ lịch sử cũ. Statistics sáu metric,
source API và repair runtime đầy đủ tiếp tục #31/#36; không suy từ foundation.

Baseline DD/API giữ nguyên; title PROPOSED còn trong schema máy đọc là nhãn lịch sử
theo ghi nhận giữ nguyên bytes v0.1. Bản Word W3-02/03 local được bổ sung appendix
triển khai, không ký duyệt hoặc đổi approved baseline thay thành viên khác.

## Tích hợp final 10/12/2026

Statistics đã có implementation: global Learner count, current cohort, first-completion snapshots, Result start snapshots và các average đúng null/zero. Owner APIs đọc đủ trang; nguồn bắt buộc lỗi trả 503. Kafka recoverer dùng topic assessment.completed.v2.DLT, giữ key/payload và chỉ recover offset sau khi gửi thành công. Kết quả nghiệm thu hiện hành theo [verification](../verification.md); các giới hạn foundation phía trên là lịch sử.
