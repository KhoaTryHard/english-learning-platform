> Checkpoint hiện hành: [Hoàn tất đồ án — 18/12/2026](closeout-2026-12-18.md). Phần dưới giữ lịch sử W5–W8, không phải trạng thái issue hiện tại.

# Task index — W5–W8, cập nhật 27/10/2026

[Kế hoạch đầy đủ](w5-w8-plan.md) · [Dữ liệu issue/coverage/workload](w5-w8-issues.json) · [Kế hoạch vận hành W6](w6-plan.md).

39 issue: giữ 19 issue cũ, thêm #23–#42. Baseline SRS/UC-AC 0.4, DD 0.2, API 0.1, UI 0.6. Hưng PM/FE; Khoa User/Content/Gateway; Huy Assessment/Progress/Kafka. Không CI/CD; [Trello Nhóm 7](https://trello.com/b/q0Cyhale/). Xem [phạm vi hiện hành](../delivery/course-only-v0.3.md).

| Issue | Milestone đích | Responsible | Loại/phạm vi |
|---|---|---|---|
| [#2](https://github.com/KhoaTryHard/english-learning-platform/issues/2) | W5 | Hưng | W5-00 — Khởi động triển khai và kiểm tra điều kiện sẵn sàng |
| [#3](https://github.com/KhoaTryHard/english-learning-platform/issues/3) | W5 | Khoa | W5-01 — Khoa triển khai User, Learning Content và API Gateway |
| [#4](https://github.com/KhoaTryHard/english-learning-platform/issues/4) | W5 | Huy | W5-02 — Huy tạo nền tảng Assessment, Progress và Kafka |
| [#5](https://github.com/KhoaTryHard/english-learning-platform/issues/5) | W5 | Hưng | W5-03 — Hưng xây dựng Frontend React và luồng học cơ bản |
| [#6](https://github.com/KhoaTryHard/english-learning-platform/issues/6) | W5 | Hưng | W5-04 — Kiểm thử tích hợp lát MVP đầu tiên |
| [#7](https://github.com/KhoaTryHard/english-learning-platform/issues/7) | W5 | Hưng | W5-05 — Review kết quả tuần 5 và bàn giao W6 |
| [#8](https://github.com/KhoaTryHard/english-learning-platform/issues/8) | W8 | Hưng | Theo dõi, không tính thêm effort — [Theo dõi FE-03][W6–W8] Lesson focus mode và Learner Dashboard |
| [#9](https://github.com/KhoaTryHard/english-learning-platform/issues/9) | W7 | Hưng | W7-08 [FE-04] Tích hợp Exercise/Quiz/Test/Attempt/Result — code từ W6 |
| [#10](https://github.com/KhoaTryHard/english-learning-platform/issues/10) | W8 | Hưng | Theo dõi, không tính thêm effort — [Theo dõi FE-05][W7–W8] My Vocabulary, Progress và History |
| [#11](https://github.com/KhoaTryHard/english-learning-platform/issues/11) | W8 | Hưng | Theo dõi, không tính thêm effort — [Theo dõi FE-06][W7–W8] Admin A-01→A-07 |
| [#12](https://github.com/KhoaTryHard/english-learning-platform/issues/12) | W8 | Hưng | W8-08 [FE-07] Responsive, accessibility và UI regression toàn MVP |
| [#13](https://github.com/KhoaTryHard/english-learning-platform/issues/13) | W6 | Khoa | W6-09 [BE-U/C/G] Chuyển cây PR #1 và khép User/Content/Gateway |
| [#14](https://github.com/KhoaTryHard/english-learning-platform/issues/14) | W7 | Khoa | W7-09 [BE-C3/C4] Review/retest My Vocabulary và Import atomic |
| [#15](https://github.com/KhoaTryHard/english-learning-platform/issues/15) | W7 | Huy | Theo dõi, không tính thêm effort — [Theo dõi BE-A1→A4][W6–W7] Assessment, Attempt/Result và deadline |
| [#16](https://github.com/KhoaTryHard/english-learning-platform/issues/16) | W8 | Huy | Theo dõi, không tính thêm effort — [Theo dõi BE-K1/K2/P1][W7–W8] Outbox → Kafka → Progress idempotent |
| [#17](https://github.com/KhoaTryHard/english-learning-platform/issues/17) | W8 | Huy | Theo dõi, không tính thêm effort — [Theo dõi BE-P2/Architecture][W6–W8] Progress/History/Statistics và dữ liệu |
| [#19](https://github.com/KhoaTryHard/english-learning-platform/issues/19) | W6 | Hưng | W6-00 — Rà soát baseline Drive/GitHub và ghi actual W5, kế hoạch W6 |
| [#20](https://github.com/KhoaTryHard/english-learning-platform/issues/20) | W6 | Huy | W6-03 [BE-APT] Đối chiếu W3-03 data dictionary với approved API/DD |
| [#21](https://github.com/KhoaTryHard/english-learning-platform/issues/21) | W6 | Khoa | W6-04 [BE-G1] Route Assessment/Progress và Idempotency-Key qua Gateway |
| [#23](https://github.com/KhoaTryHard/english-learning-platform/issues/23) | W6 | Khoa | W6-05 [Quyền repo] Khắc phục Assignee Huy1188 và xác nhận quy trình PR |
| [#24](https://github.com/KhoaTryHard/english-learning-platform/issues/24) | W6 | Hưng | W6-06 [FE-03] Khép Lesson focus mode và kiểm thử nội dung học |
| [#25](https://github.com/KhoaTryHard/english-learning-platform/issues/25) | W6 | Huy | W6-07 [BE-A1/A2/A3] Assessment thật: Question, readiness và Exercise → Result |
| [#26](https://github.com/KhoaTryHard/english-learning-platform/issues/26) | W6 | Hưng | W6-08 [QA/PM] Smoke W6, peer review và bàn giao W7 |
| [#27](https://github.com/KhoaTryHard/english-learning-platform/issues/27) | W7 | Huy | W7-01 [BE-A3/A4] Quiz/Test, server deadline, resume và chấm điểm an toàn |
| [#28](https://github.com/KhoaTryHard/english-learning-platform/issues/28) | W7 | Hưng | W7-02 [FE-06] Admin User và quản lý Course/Module/Lesson/Content |
| [#29](https://github.com/KhoaTryHard/english-learning-platform/issues/29) | W7 | Hưng | W7-03 [FE-06] Admin import Vocabulary XLSX và Lesson DOCX |
| [#30](https://github.com/KhoaTryHard/english-learning-platform/issues/30) | W7 | Huy | W7-04 [BE-K1] Kafka broker/topic và Outbox relay AssessmentCompleted |
| [#31](https://github.com/KhoaTryHard/english-learning-platform/issues/31) | W7 | Khoa | W7-05 [BE-U/C] Kiểm chứng owner APIs cho Progress và Statistics |
| [#32](https://github.com/KhoaTryHard/english-learning-platform/issues/32) | W7 | Hưng | W7-06 [FE-05] Khép My Vocabulary: collection, unavailable và đổi Course |
| [#33](https://github.com/KhoaTryHard/english-learning-platform/issues/33) | W7 | Hưng | W7-07 [QA/PM] Tích hợp W7 Quiz/Test/Admin và review kế hoạch W8 |
| [#34](https://github.com/KhoaTryHard/english-learning-platform/issues/34) | W8 | Huy | W8-01 [BE-K2/P1] Consumer idempotent và LessonCompletion/Progress thật |
| [#35](https://github.com/KhoaTryHard/english-learning-platform/issues/35) | W8 | Huy | W8-02 [BE-P2] Progress, History và Learner Dashboard APIs |
| [#36](https://github.com/KhoaTryHard/english-learning-platform/issues/36) | W8 | Huy | W8-03 [BE-P2] Sáu nhóm Statistics qua owner APIs và filter Course/Level |
| [#37](https://github.com/KhoaTryHard/english-learning-platform/issues/37) | W8 | Hưng | W8-04 [FE-06] Admin Exercise/Quiz/Test và Question management |
| [#38](https://github.com/KhoaTryHard/english-learning-platform/issues/38) | W8 | Hưng | W8-05 [FE-06] Admin Statistics sáu nhóm metric và trạng thái dữ liệu |
| [#39](https://github.com/KhoaTryHard/english-learning-platform/issues/39) | W8 | Hưng | W8-06 [FE-03/05] Nối Dashboard, Progress và History với backend thật |
| [#40](https://github.com/KhoaTryHard/english-learning-platform/issues/40) | W8 | Hưng | W8-07 [QA/PM] Smoke toàn MVP và bàn giao Development cho W9 |
| [#41](https://github.com/KhoaTryHard/english-learning-platform/issues/41) | W8 | Khoa | W8-09 [BE-U/C/G] Regression bảo mật, persistence và runbook môi trường W9 |
| [#42](https://github.com/KhoaTryHard/english-learning-platform/issues/42) | W6 | Khoa | W6-10 [Contract/Security] Khép internal auth User/Gateway để Assessment/Progress tích hợp |

- W5 #2–#7 giữ lịch sử; remaining nối task hiện hành. #5 review 2h thực hiện W6, #6/#7 review cùng #26. Không backdate actual.
- #8/#10/#11/#15/#16/#17 là gói theo dõi. Task con/related có tuần, target, checklist và effort; không cộng parent + child.
- #9 review code/MOCK W6 (1h), real integration W7 (3h); milestone W7 là đích khép FE-04. Dashboard/Progress thật ở #39 W8.
- #2/#19 đã đóng theo phạm vi báo cáo; issue code còn review/integration giữ mở. Trạng thái mới nhất xem GitHub, không suy từ kế hoạch.
- #23 giao Khoa xử lý collaborator/Assignee Huy1188. Cho đến khi quyền được xác minh, Responsible Huy trong body vẫn có hiệu lực; không gán người khác thay.
- Milestone lưu ngày; giờ target trong issue dùng UTC+7. Remaining/capacity là đề xuất PM, actual cần evidence. Quy tắc Done/PR/review xem [CONTRIBUTING](../../CONTRIBUTING.md).

[Snapshot task index trước khi phân đủ bốn tuần](https://github.com/KhoaTryHard/english-learning-platform/blob/7034666/docs/planning/task-index.md) giữ để truy vết, không phải lịch hiện hành.
