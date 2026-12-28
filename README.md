# English Learning Platform

## Đăng ký nhiều khóa học

[Hồ sơ v0.3 và kết quả kiểm tra](docs/delivery/course-only-v0.3.md) · [Báo cáo Word](docs/delivery/BaoCaoQLDA-v0.3.docx) · [PDF](docs/delivery/BaoCaoQLDA-v0.3.pdf)

Học viên chọn **Đăng ký học** trên thẻ khóa học. Khi đã đăng ký, chọn **Tiếp tục học** để quay lại. Mỗi khóa có tiến độ riêng. Thống kê toàn hệ thống đếm mỗi học viên một lần.

Xem [API công khai v0.3](contracts/http/public-v0.3.yaml), [API nội bộ v0.3](docs/contracts/internal-v0.3.yaml) và [hướng dẫn nâng cấp](docs/contracts/course-enrollment-v0.3.md).


MVP học tiếng Anh dùng React/TypeScript, Java25/Spring Boot4.0.8, bốn PostgreSQL17 và Kafka. Docker final chạy frontend Nginx, Gateway, User, Content, Assessment và Progress/Statistics thật. Hướng dẫn hiện hành: [demo local](docs/runbooks/khoa-local-demo.md), [kiểm thử](docs/verification.md), [traceability](docs/traceability.md).

Bàn giao đồ án hiện hành: [gói hồ sơ và phiếu nghiệm thu](docs/delivery/handoff-2026-12-18.md), [thứ tự việc Khoa/Huy/Hưng](docs/planning/closeout-2026-12-18.md). Xác nhận thành viên và release main còn PENDING; production HOLD. [Evidence MVP ngày 10/12](docs/evidence/final-2026-12-10/manifest.json) được giữ riêng theo đúng source đã kiểm thử.

## Independently deployable folders

```text
backend/services/user-service/              # standalone Maven app + Dockerfile + compose + user_db
backend/services/learning-content-service/  # standalone Maven app + Dockerfile + compose + content_db
backend/services/assessment-service/        # standalone Maven app + Exercise + transactional Outbox
backend/services/progress-service/          # standalone Maven app + progress_db
backend/api-gateway/               # separate gateway image; no business database
shared/platform-core/      # canonical infrastructure SDK snapshot, no business entities
```

See the [Assessment runbook](backend/services/assessment-service/README.md), [Progress runbook](backend/services/progress-service/README.md) and [Huy handoff](docs/planning/w5-02-huy-handoff.md) for the standalone Huy services.

You can copy either User or Learning Content service folder to another machine and build it there: `./mvnw.cmd verify` or `docker build -t group7-user-service:local .` inside `backend/services/user-service/`; use `group7-learning-content-service:local` in `backend/services/learning-content-service/`. Each application inherits directly from Spring Boot and includes its SDK snapshot, migrations, templates/test fixtures, wrapper and deployment files. It does not need a sibling folder, repository parent POM or unpublished SDK JAR. See the README inside each folder for peer URLs/public keys and standalone database provisioning.

Root Maven/Compose cover the original User/Content/Gateway slice; seeing two business services there does not mean the project has only two services. Assessment and Progress are standalone Maven applications with their own databases. The full demo runbook composes all four business services, Gateway, frontend and Kafka; `scripts/verify-final.ps1` builds and tests both standalone applications as well as the root Maven modules. SDK updates are explicit and checked with `python scripts/sync-sdk.py --check`.

## Legacy minimal profile

Phần này giữ cho ba service User/Content/Gateway và mock demo lịch sử. Để chạy toàn MVP, dùng runbook demo local ở trên.

Requirements: Docker Desktop (Linux containers), OpenSSL and PowerShell 7 or bash. For local Maven tests also install JDK 25.

```powershell
./scripts/init-dev.ps1
docker compose build user content api
docker compose --profile demo up -d --no-build
./scripts/bootstrap-admin.ps1 -Email admin@example.com
./scripts/seed-content.ps1
```

Gateway: http://localhost:8080. Frontend Origin default: http://localhost:5173. Admin password is in the ignored local `.secrets/admin_password` file; do not copy it into Git or API reports. CLI provisioning exits after completion; seeded courses start as drafts. Learners can enroll directly after publication.

```powershell
$env:JAVA_HOME='C:/path/to/jdk-25'
./mvnw.cmd verify
python -m pip install -r scripts/requirements-dev.txt
python scripts/smoke.py
```

For Linux/macOS use `bash scripts/init-dev.sh`, then the same Docker/Maven commands. Use `.env` for FRONTEND_ORIGIN, SECURE_COOKIES, MEDIA_HOSTS, ASSESSMENT_URL and GATEWAY_PORT. Configure HTTPS and SECURE_COOKIES=true for deployment. The development mock is not a production fallback.

## Database access

Default compose exposes only Gateway. `compose.debug.yaml` binds PostgreSQL to localhost:5541/5542 for inspection. Use separate migration/runtime credentials from `.secrets`. Services cannot join the other database network. Bootstrap roles are never mounted in application containers. Flyway migration containers run before runtime; Hibernate validates the mapped schema.

## Monorepo ownership

Phân công gốc: Khoa User/Content/Gateway; Huy Assessment/Progress/Kafka; Hưng frontend. Đợt final08/12 Khoa hoàn thiện tích hợp và phần còn lại cả ba phạm vi theo yêu cầu; không thay chữ ký/review cá nhân. See [migration](docs/architecture/migration-plan.md) and [Khoa checkpoint](docs/reviews/2026-10-28-khoa.md).

## Delivery and review

See [architecture](docs/architecture.md), [data dictionary](docs/database.md), [contract change](docs/contracts/CHANGELOG.md), [traceability](docs/traceability.md), [operations](docs/operations.md), and [verification evidence](docs/verification.md).

W3-00 v0.2 and public/internal v0.1 are frozen. The [internal v0.1.1 baseline](docs/contracts/internal-auth-decision-2026-11-01.md) requires coordinated User/Gateway deployment. User/Content and Assessment/Progress each use their own PostgreSQL17 database. Khoa's28/11 foundation decision accepts the current physical V1/JSON/count projection; dictionary/ERD reconciliation continues in #20. Full consumer/MVP acceptance remains tracked separately.

## Frontend

See the [React frontend guide](frontend/README.md) for local development and manual tests.
