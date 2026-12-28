# Truy vết v0.3

[65 thao tác](traceability-v0.3.json) đối chiếu với Gateway. PB-03 / UC-02 / AC-05 kiểm tra đăng ký trực tiếp, chuyển khóa và đăng ký lại. PB-08 lưu tiến độ theo khóa và lịch sử từng lượt. PB-12 lọc thống kê theo đăng ký. [Kết quả hiện hành](delivery/course-only-v0.3.md).

## Hồ sơ kiểm thử lịch sử ngày 10/12/2026

Owner Khoa. Ma trận operation/PB/UC/AC máy đọc: [63 operations](traceability-final.json). Nguồn là public v0.1; route coverage không tự chứng minh từng operation đã chạy E2E. Kết quả hành vi và phạm vi từng lượt theo [verification](verification.md).

| Phạm vi | UC | Nguồn kiểm chứng hành vi |
|---|---|---|
| PB01 Auth, PB02 Profile | UC01 | core LIVE; Learner browser; User security/session tests |
| PB03 Setup | UC02 | core Course/Level validation; Learner browser |
| PB04 Nội dung học | UC03 | Lesson GET không completion; browser; readiness và Content tests |
| PB05 My Vocabulary | UC06 | source update/duplicate/remove; flashcard account isolation; browser |
| PB06 Exercise, PB07 Quiz/Test/Result | UC04, UC05 | core/precision LIVE; deadline/relogin/two-tab browser; Assessment PostgreSQL tests |
| PB08 Dashboard/Progress/History | UC05 | core0→50→100, snapshots; broker/crash/DLT/replay; Progress PostgreSQL tests |
| PB09 User, PB10 Content, PB11 Assessment | UC07, UC08, UC09 | Admin desktop/mobile LIVE; fractional question edit; owner tests |
| PB12 Statistics | UC10 | sáu metric fixture tính tay; decimal boundary LIVE; filters/null/503; browser |
| PB13 Import | UC11 | Admin XLSX/DOCX LIVE; invalid/macro/rollback và Content transaction tests |

AC01–19 và AC23 được nối qua operations trong JSON. AC20–22 nằm trong `crossCuttingCriteria`, liên kết bằng chứng kiến trúc, tích hợp và peer review; AC22 còn chờ xác nhận thành viên. Không suy một test thành mọi AC. Security/ownership/CSRF, persistence/restore và keyboard/mobile có evidence riêng. NFR performance/availability không tự đặt SLA hay ngưỡng tải chưa được baseline yêu cầu. Số viewport executions không phải số nghiệp vụ độc lập.

## Ma trận User/Content lịch sử

Phần dưới là trace operation ban đầu, giữ để đối chiếu; trạng thái và giới hạn của checkpoint cũ không thay kết quả final.

# FR / AC / API / implementation trace

| Operation | Owner | FR | AC | Implementation / verification |
|---|---|---|---|---|
| getCsrf: GET /api/v1/auth/csrf | User Service | FR-01, FR-02, FR-03 | AC-01, AC-02, AC-19 | UserController; PostgreSQL tests / Gateway smoke contract check |
| register: POST /api/v1/auth/register | User Service | FR-01, FR-05 | AC-01, AC-19 | UserController; PostgreSQL tests / Gateway smoke contract check |
| login: POST /api/v1/auth/login | User Service | FR-02, FR-05 | AC-02, AC-19 | UserController; PostgreSQL tests / Gateway smoke contract check |
| logout: POST /api/v1/auth/logout | User Service | FR-03, FR-05 | AC-02, AC-19 | UserController; PostgreSQL tests / Gateway smoke contract check |
| getMyProfile: GET /api/v1/me/profile | User Service | FR-04, FR-05 | AC-03, AC-19 | UserController; PostgreSQL tests / Gateway smoke contract check |
| patchMyProfile: PATCH /api/v1/me/profile | User Service | FR-04, FR-05 | AC-03, AC-19 | UserController; PostgreSQL tests / Gateway smoke contract check |
| getLearningSetup: GET /api/v1/me/learning-setup | User Service | FR-06, FR-07 | AC-05, AC-06 | UserController; PostgreSQL tests / Gateway smoke contract check |
| putLearningSetup: PUT /api/v1/me/learning-setup | User Service | FR-06, FR-07 | AC-05, AC-06 | UserController; PostgreSQL tests / Gateway smoke contract check |
| listUsers: GET /api/v1/admin/users | User Service | FR-05 | AC-04 | UserController; PostgreSQL tests / Gateway smoke contract check |
| getUser: GET /api/v1/admin/users/{userId} | User Service | FR-05 | AC-04 | UserController; PostgreSQL tests / Gateway smoke contract check |
| patchUser: PATCH /api/v1/admin/users/{userId} | User Service | FR-05 | AC-04 | UserController; PostgreSQL tests / Gateway smoke contract check |
| listCourses: GET /api/v1/courses | Learning Content Service | FR-06 | AC-05 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| getCourse: GET /api/v1/courses/{courseId} | Learning Content Service | FR-06, FR-08 | AC-07, AC-08 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| listLevels: GET /api/v1/courses/{courseId}/levels | Learning Content Service | FR-06, FR-07 | AC-05 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| listModules: GET /api/v1/courses/{courseId}/modules | Learning Content Service | FR-08 | AC-07, AC-08 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| listLessons: GET /api/v1/modules/{moduleId}/lessons | Learning Content Service | FR-08 | AC-07, AC-08 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| getLessonLearning: GET /api/v1/lessons/{lessonId} | Learning Content Service | FR-08, FR-09 | AC-07, AC-08 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| listSavedVocabulary: GET /api/v1/me/vocabulary | Learning Content Service | FR-10, FR-11 | AC-09, AC-10 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| saveVocabulary: PUT /api/v1/me/vocabulary/{vocabularyId} | Learning Content Service | FR-10 | AC-09 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| removeVocabulary: DELETE /api/v1/me/vocabulary/{vocabularyId} | Learning Content Service | FR-11 | AC-10 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminListCourses: GET /api/v1/admin/courses | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| createCourse: POST /api/v1/admin/courses | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminGetCourse: GET /api/v1/admin/courses/{courseId} | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| patchCourse: PATCH /api/v1/admin/courses/{courseId} | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminListModules: GET /api/v1/admin/modules | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| createModule: POST /api/v1/admin/modules | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminGetModule: GET /api/v1/admin/modules/{moduleId} | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| patchModule: PATCH /api/v1/admin/modules/{moduleId} | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminListLessons: GET /api/v1/admin/lessons | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| createLesson: POST /api/v1/admin/lessons | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminGetLesson: GET /api/v1/admin/lessons/{lessonId} | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| patchLesson: PATCH /api/v1/admin/lessons/{lessonId} | Learning Content Service | FR-17 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminListVocabulary: GET /api/v1/admin/vocabulary | Learning Content Service | FR-18 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminGetVocabulary: GET /api/v1/admin/vocabulary/{vocabularyId} | Learning Content Service | FR-18 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| patchVocabulary: PATCH /api/v1/admin/vocabulary/{vocabularyId} | Learning Content Service | FR-18 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminListLearningContent: GET /api/v1/admin/learning-contents | Learning Content Service | FR-18 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| createLearningContent: POST /api/v1/admin/learning-contents | Learning Content Service | FR-18 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| adminGetLearningContent: GET /api/v1/admin/learning-contents/{contentId} | Learning Content Service | FR-18 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| patchLearningContent: PATCH /api/v1/admin/learning-contents/{contentId} | Learning Content Service | FR-18 | AC-16 | ContentController + ContentStore; PostgreSQL tests / Gateway smoke contract check |
| importVocabulary: POST /api/v1/admin/imports/vocabulary | Learning Content Service | FR-21 | AC-23 | ImportController + Imports; PostgreSQL tests / Gateway smoke contract check |
| importLessons: POST /api/v1/admin/imports/lessons | Learning Content Service | FR-21 | AC-23 | ImportController + Imports; PostgreSQL tests / Gateway smoke contract check |
| getTemplateVocabulary: GET /api/v1/admin/import-templates/vocabulary | Learning Content Service | FR-21 | AC-23 | ImportController + Imports; PostgreSQL tests / Gateway smoke contract check |
| getTemplateLessons: GET /api/v1/admin/import-templates/lessons | Learning Content Service | FR-21 | AC-23 | ImportController + Imports; PostgreSQL tests / Gateway smoke contract check |

## Open reviewer actions

Khoa code/contract/fixture evidence does not close Huy's schema/architecture work or Hưng's WBS review. API-04 SRS/UC-AC 0.4 still requires actual cross-review. API-05/07/08/11 across Assessment/Progress require owner integration; this package provides Content context/readiness adapter and User setup/cohort only. API-14/Figma not assessed. FIXTURE-01 files and expected results are in docs/fixtures, parser tests and verification report.


## Issue alignment — 28/10/2026

[Checkpoint hiện hành](reviews/2026-10-28-khoa.md) nối #3/#13/#14/#21/#31/#41/#42 với code, test độc lập, tích hợp thật và review/merge. Bằng chứng Java 25 ở [report](evidence/khoa-java25-2026-10-28.json); public API rows trên giữ approved v0.1. #14 macro container →415 trước transaction; #42 session repository unavailable →503, invalid CSRF/session →403. Các gate Huy/Hưng và proposal không được đóng bằng owner tests.
