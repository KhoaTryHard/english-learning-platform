# Regression W9 và chuẩn bị demo W10 — 26/12/2026

[Báo cáo backend và phần Khoa phối hợp](handoffs/khoa-w9-2026-12-26.md) đối chiếu phiên bản ứng dụng `01bbefa` sau khi tích hợp #63 và #64. [Hướng dẫn chạy lại](runbooks/khoa-w10-2026-12-26.md) áp dụng cho môi trường TEST riêng. Các lượt kiểm thử trình duyệt bên dưới giữ nguyên phạm vi và ngày chạy.

# Browser revalidation và tích hợp develop — 19/12/2026

Chủ repository yêu cầu tạm dừng test và merge vào develop. Source mới `7fa988190b8d9cef1c27f9dfc5edbe5d38279173` bổ sung kiểm tra input/PATCH/ACK và dữ liệu đọc lại cho thao tác lưu Lesson trong E2E; ca Admin targeted WebKit mobile 3/3, lint/typecheck PASS.

Chưa có lượt 66/66 PASS trong phiên này. Hai lượt đầy đủ trước ở `50ddf6e` đều 65/66, lần lượt lỗi media clock WebKit và đọc nội dung Lesson cũ. Lượt trên stack tái sử dụng bị dừng do ảnh Firefox vượt 32767px; lượt trên stack TEST mới dừng theo yêu cầu chủ repo sau sáu ca hoàn tất PASS. Không cộng kết quả các lượt để ghi PASS. [Receipt đã loại dữ liệu tài khoản](evidence/browser-e2e-2026-12-19/integration-status.json), [technical review](../.forgewright/code-reviewer/2026-12-19-develop-integration.md). Kiểm thử tiếp và smoke sau merge đang tạm dừng; nghiệm thu thành viên/manual accessibility vẫn riêng biệt.

# Kiểm chứng closeout — 18/12/2026

Một lượt đầy đủ `scripts/verify-final.ps1` PASS tại source `a63694cc5b919ac00b7a98be482bf0dbe4c7bc23`, kết thúc 22:21 +07:00. [Manifest mới](evidence/closeout-2026-12-18/manifest.json), [gói bàn giao](delivery/handoff-2026-12-18.md).

150 Java PASS +1 readiness opt-in SKIP; 70 frontend +15 tooling PASS; 66 browser trên Chromium/Firefox/WebKit × desktop/mobile, không retry/skip/flaky. Core38, precision5, fault78, DLT15, extra1082, backup/restore/restart và seed lặp PASS. API/DB/Kafka thật, frontend Nginx; injection chỉ ở các ca được ghi nhãn.

180 axe scans không có violation; 35 scans có rule color-contrast incomplete. Bốn kiểm tra keyboard ở trang link-only trên Windows headless WebKit cần manual Safari. Không chứng nhận thiết bị thật hoặc đầy đủ WCAG. Manual demo và xác nhận thành viên vẫn PENDING; production HOLD. Lượt đầu 62/66 và các lượt targeted được giữ trong prior-runs.json, không cộng dồn để thay lượt đầy đủ.

Phần dưới giữ nguyên lịch sử và source kiểm thử ngày 10/12.

# Nghiệm thu MVP final — 10/12/2026

Canonical; owner Khoa. Source đã kiểm thử `24a1342ed6ec0bbc1ec6483ad3e02200c9a67bdc`; [manifest và checksums](evidence/final-2026-12-10/manifest.json), [trace PB/UC/AC](traceability.md), [runbook demo](runbooks/khoa-local-demo.md).

Một lượt `scripts/verify-final.ps1` từ checkout sạch, project TEST mới `khoa-backlog-demo-final5-20261210`, PostgreSQL 17/Kafka thật và frontend Nginx đã PASS. Root Maven: 63 PASS, 1 readiness opt-in SKIP; Assessment 42 PASS; Progress 45 PASS; frontend 70 unit/UI PASS, lint/typecheck/production build PASS. Service transaction tests dùng PostgreSQL riêng; boot/wiring tests có cấu hình H2 rõ ràng.

- API core: 38 kiểm tra nghiệp vụ PASS; precision LIVE xác nhận các ranh giới làm tròn.
- Browser: 9 kịch bản × desktop/mobile Chromium emulation = 18 PASS trong một lượt, 0 skip/retry. Bao gồm audio thực sự phát và import A không tiếp tục lưu dưới B sau SPA logout/login.
- Fault/recovery: 77 kiểm tra PASS; DLT backcheck bổ sung 15 PASS, failed publication giữ offset và replay nguyên key/payload. Event duplicate không thêm DLT hoặc thay đổi business rows.
- Paging/import: hơn 100 Learner/Course, đối chiếu owner/API/Statistics, dữ liệu XLSX, macro rejection và atomicity PASS. Restore/restart: mọi bảng public và constraints của bốn database PASS, trên DB TEST riêng cùng cluster.
- Runner chuyển về cùng release image với fault probes tắt, seed demo hai lần giữ fixture IDs. Demo tại http://127.0.0.1:5173; Listening cần Internet cho URL HTTPS ghim commit.

Ca #49 chủ động trả PUT503 tại browser; ca import isolation trì hoãn một response thật. Các fault này được ghi rõ; các bước còn lại dùng API thật. Mobile là viewport emulation, không tuyên bố thiết bị thật hoặc đa trình duyệt. Raw state/log chứa credentials giữ trong `.tools`, evidence công khai đã loại bí mật.

Các lượt trước có lỗi Listening availability hoặc constraint formatting được giữ làm lịch sử; không cộng PASS rời để thay lượt final đầy đủ. Full suite được chạy sau khi sửa race import A→B. Independent AI review không tạo approval/chữ ký thay thành viên. Chủ repository đã yêu cầu tạo PR và merge `develop`; trạng thái GitHub được xác minh riêng khi bàn giao. Bản này phục vụ MVP demo local; production HOLD.

## Checkpoint lịch sử

Phần dưới giữ nguyên kết quả theo ngày và phạm vi cũ.

# Verification hiện hành — 28/10/2026, Java 25

Owner regression PASS tại source `a9f4664263cfe159ea6c8e14ace9d805e9b311ad`. [Checkpoint](reviews/2026-10-28-khoa.md) và [report](evidence/khoa-java25-2026-10-28.json) ghi 47 JUnit, 3 isolated builds/images, 4 Compose configs, 43 owner operations/62 Gateway requests, 2 frontend LIVE first-slice tests, session fault 503/403, all-table same-cluster restore và DB/app restart persistence. Assessment readiness MOCK; full Assessment/Progress/Kafka, internal v0.1.1 decision và peer acceptance chưa hoàn tất. Dùng [runbook](runbooks/khoa-w9.md) để chạy lại; các report dưới đây là lịch sử và được giữ nguyên.

Bổ sung gói auth/readiness, source `27da99d003ed84c958c058e8982e590a5f013198`: [report](evidence/khoa-auth-readiness-handoff-2026-10-28.json) ghi full verify 51 PASS/1 opt-in LIVE SKIPPED, 4 driver regressions với stubs, fixture preparation thật không WireMock PASS. Readiness LIVE bốn pha và team approval vẫn NOT_RUN/PENDING; [hướng dẫn](runbooks/khoa-w9.md).

---

# Verification evidence — 14/10/2026 (Asia/Saigon)

**PASS:** [CI run 38436751397](https://github.com/KhoaTryHard/english-learning-platform/actions/runs/38436751397), tested application source `72cddb1d9f2715cfdad142950667503f7fc779f3`.

- 16 JUnit tests: 2 core validation, 5 User PostgreSQL/HTTP/security, 3 import boundary/fallback, 6 Content PostgreSQL/private API/concurrency tests. Zero failures, errors or skipped tests. [Summary](verification-junit.json)
- All 43 owner public operations passed response-schema checks through Gateway: 62 requests including CSRF/RBAC, hidden-parent saved vocabulary and logout failures. [Smoke report](verification-smoke.json)
- Fresh Docker Compose build/start, separate migration/runtime roles, Hibernate schema validation, Admin bootstrap and Course/Level seed passed.
- Isolated backup/restore of both databases preserved row counts, constraints and Flyway history; restart preserved account/setup/revocation/session/content/saved-relation counts. Gateway has no database credentials. [Operations report](verification-operations.json)
- Frozen public/internal v0.1 SHA-256 and owner operation inventory passed. Internal v0.1.1 remains a separate user-authorized implementation proposal requiring reviewer acceptance.

Local Java 21 compilation and core tests passed. Local Docker later stopped on an explicit insufficient C-drive disk-space error; complete runtime evidence above comes from GitHub Actions on Linux. No user Docker volume was deleted. Initial dependency-version, Windows CRLF/timezone, security bean and readiness/error-mapping failures were fixed before the passing run.

Assessment is **MOCK_ONLY** in this evidence. Real Assessment/Progress/Kafka, UI/Figma and full MVP acceptance are not certified. CI does not replace Huy/Hưng review, approve the internal proposal or close outstanding W3 design gates.
