---
title: Demo và nghiệm thu MVP final local
status: active
owner: Khoa
scope: Vận hành demo local và kịch bản kiểm thử E2E thủ công cho nhóm trình bày MVP
last_reviewed: 2026-12-10
canonical: true
---

# Demo và nghiệm thu MVP final local

Canonical; owner Khoa; last reviewed10/12/2026. Frontend Nginx, Gateway, User, Content, Assessment, Progress/Statistics, bốn PostgreSQL17 và Kafka thật. Production HOLD. [Kết quả actual](../verification.md).

## Chạy bản bàn giao

Cần Docker Desktop Linux containers đang chạy, Compose hỗ trợ !override/!reset, PowerShell7, OpenSSL. Image build dùng Node24/JDK25 trong Docker. Chuẩn bị RAM cho năm Java apps và broker; build tuần tự khi máy hạn chế RAM.

```powershell
$env:COMPOSE_PARALLEL_LIMIT='1'
./scripts/khoa-local-demo.ps1 -Action start -Project khoa-backlog-demo-final5-20261210 -ImageTag final-20261210 -SubnetPrefix 10.248
./scripts/khoa-local-demo.ps1 -Action status -Project khoa-backlog-demo-final5-20261210
```

Mở http://127.0.0.1:5173. Admin admin@example.com; password tại .secrets/admin_password trong checkout. Learner demo, IDs và passwordFile được ghi trong .tools/<project>-fixture.json. Secrets không đưa lên Git. Dùng đúng127.0.0.1 để phù hợp Origin/CSRF.

Project/subnet trên là stack đã nghiệm thu trên máy Khoa. Trên máy khác, kiểm tra network/routes rồi chọn project và subnet riêng. Các mạng dùng .0.0/24 đến .4.0/24 của prefix; không đổi subnet của project có dữ liệu. DB/Kafka không publish port; probe backend chỉ bind loopback. Không chạy fault suite đồng thời với demo/browser khác.

Seed Course/Level dùng owner seed mode; Learner/Module/Lesson/Exercise/Vocabulary được tạo qua API, seed lặp giữ IDs. Exercise0 điểm vẫn complete; retake có Result/History mới nhưng không tăng completion. Thử Admin User/Content/Assessment/Question, XLSX/DOCX và Statistics. Admin Level filter nhập UUID theo publicv0.1; backend kiểm thuộc Course. Flashcard là trạng thái ôn session theo tài khoản, không đồng bộ đa thiết bị.

## Manual E2E

**Demo E2E thủ công: 25–30 phút.**

Kịch bản dành cho Khoa và thành viên trình bày dự án, đi qua User/Content/Gateway, Assessment/Progress/Kafka và frontend của cả ba phạm vi Khoa, Huy, Hưng. Trong ứng dụng có hai vai trò dùng ở đây: **Learner** và **Admin**. Thời lượng 25–30 phút dành cho tám ca chính, sau khi chuẩn bị xong dữ liệu; các ca mở rộng chạy sau.

Đây là hướng dẫn thao tác và tiêu chí mong đợi. Bảng kết quả ở cuối để trống cho người chạy; bằng chứng nghiệm thu đã thực hiện nằm tại [verification](../verification.md), không dùng để điền PASS thay cho lượt thủ công mới. Đối chiếu phạm vi nghiệp vụ tại [traceability](../traceability.md).

### Chuẩn bị trước buổi demo

1. Chạy hoặc kiểm tra stack theo phần **Chạy bản bàn giao** ở trên. Mở `http://127.0.0.1:5173`; dùng cùng địa chỉ này suốt buổi demo.
2. Mở cửa sổ thường cho Admin và cửa sổ ẩn danh cho Learner để tách cookie. Giữ nguyên tab Learner cho ca Flashcard và đổi tài khoản.
3. Đăng nhập Admin bằng `admin@example.com`; lấy mật khẩu từ `.secrets/admin_password` trong đúng checkout đang chạy stack.
4. Chọn mã buổi demo dạng `YYYYMMDD-HHMMSS`, ví dụ `20261210-230000`. Dùng hậu tố đó cho tên bài và email để tránh trùng dữ liệu cũ.
5. Chuẩn bị email A `demo-a-<ma-buoi>@example.com`, email B `demo-b-<ma-buoi>@example.com` và mật khẩu tự chọn: ít nhất 15 ký tự Unicode, tối đa 72 byte UTF-8. Tạo A tại E2E-01, B tại EXT-06.
6. Có Internet, bật âm lượng và thử thiết bị phát âm thanh. Listening dùng file WAV thật qua HTTPS.
7. Giữ nguyên nội dung, trạng thái xuất bản và khóa/trình độ của Learner từ E2E-02 đến hết E2E-08. Chạy một người thao tác, không chạy suite hoặc lượt làm khác đồng thời để so sánh số liệu chính xác.

| Dữ liệu mẫu | Giá trị |
|---|---|
| Khóa học | Demo English |
| Course UUID | `10000000-0000-4000-8000-000000000001` |
| Trình độ | A1 |
| Level UUID để lọc Statistics | `10000000-0000-4000-8000-000000000002` |
| Bài học | Khoa Final Demo - Greetings |
| Câu hỏi Exercise | Hello means xin chào. |
| Đáp án đúng / điểm | Đúng / 1 |
| Listening | Greetings listening |

Lesson/Assessment ID được tạo riêng theo stack. Mở `.tools/<project>-fixture.json` trong checkout chạy demo để lấy `lessonId`, `assessmentId`, `courseId`, `levelId`; không sao chép toàn file vào evidence. Với stack bàn giao, project là `khoa-backlog-demo-final5-20261210`. Mở bài bằng menu khóa học hoặc ghép `http://127.0.0.1:5173/lessons/<lessonId>`. Nếu thiếu fixture/nội dung, chuẩn bị lại theo runbook trước khi chạy; ghi BLOCKED nếu chưa đủ điều kiện.

**Quy ước đánh giá:** chỉ ghi PASS khi đủ kết quả mong đợi. Với Progress, History và Statistics, bấm nút làm mới mỗi vài giây, tối đa 45 giây sau khi nộp. Đây là ngưỡng chờ của kịch bản. Nếu dịch vụ chạy nhưng số liệu vẫn sai hoặc thiếu, ghi FAIL; nếu môi trường chưa sẵn sàng, ghi BLOCKED cùng nguyên nhân. Ghi số liệu thực tế, không đặt lại database để làm khớp kỳ vọng.

### Chuẩn bị Quiz và Test bằng Admin

Mở **Bài luyện tập và kiểm tra** tại `/admin/assessments`, tạo hai bài sau:

| Thuộc tính | Quiz | Test |
|---|---|---|
| Tên bài | `DEMO Quiz <ma-buoi>` | `DEMO Test <ma-buoi>` |
| Loại bài | QUIZ | TEST |
| Khóa học của bài | Demo English | Demo English |
| Bài học liên kết | Không gắn bài học | Không gắn bài học |
| Thời gian (giây) | 120 | 120 |
| Loại câu hỏi | Đúng / Sai | Chọn một đáp án |
| Nội dung câu hỏi | Hello means tạm biệt. | Which word means xin chào? |
| Lựa chọn | Đúng / Sai | Lựa chọn 1: Hello; lựa chọn 2: Goodbye |
| Đáp án đúng | Sai | Hello |
| Điểm | 1 | 1 |

1. Bấm **Tạo bài mới**, nhập tên, loại, khóa học và thời gian; bấm **Lưu cấu hình**.
2. Mở **Xem / sửa** bài vừa tạo nếu trình sửa chưa mở. Bấm **Thêm câu hỏi**, chọn loại câu hỏi và nhập dữ liệu trong bảng.
3. Với Test, nhập hai lựa chọn và đánh dấu **Đáp án đúng 1**. Với Quiz, chọn **Đáp án đúng: Sai**. Bấm **Lưu câu hỏi**.
4. Bật **Sẵn sàng nhận lượt làm mới**, bấm **Lưu cấu hình**.
5. F5, mở lại từng bài để kiểm tra câu hỏi, đáp án, điểm, thời gian và trạng thái sẵn sàng còn đúng.

**Đạt:** cả hai bài có một câu hỏi và sẵn sàng nhận lượt làm. Chưa làm hai bài bằng Learner trước E2E-02.

**Lời dẫn:** “Quản trị viên cấu hình nội dung và đáp án; học viên làm bài, máy chủ chịu trách nhiệm chấm điểm.”

### E2E-01 — Đăng ký, đăng nhập và lưu hồ sơ

1. Trong cửa sổ Learner, mở `/register`.
2. Nhập **Họ tên**, email A mới, **Mật khẩu**, **Xác nhận mật khẩu**; bấm **Tạo tài khoản**.
3. Kiểm tra thông báo **Tài khoản đã được tạo. Bạn có thể đăng nhập ngay.**, rồi đăng nhập.
4. Mở `/profile`, sửa họ tên rồi bấm **Lưu thay đổi**.
5. Nhấn F5.

**PASS:** tài khoản được tạo và đăng nhập được; hiển thị **Đã cập nhật hồ sơ.** khi lưu; họ tên mới giữ nguyên sau F5.

### E2E-02 — Chọn khóa học và ghi số liệu ban đầu

1. Trong Learner, mở `/setup`, chọn **Demo English → A1 → Bắt đầu học**.
2. Mở `/progress`, ghi tổng số bài học là `T`. Mở `/history`.
3. Xác nhận tài khoản mới có **0/T bài học hoàn thành**, chưa có lượt làm được ghi nhận.
4. Trong Admin, mở `/admin/statistics`, chọn **Demo English**, nhập Level UUID A1 vào **Mã trình độ (tùy chọn)**, bấm **Áp dụng bộ lọc**.
5. Chụp các bộ đếm ban đầu: Exercise, Quiz, Test và **Lượt hoàn thành bài học lần đầu**. Ghi vào bảng đối chiếu ở E2E-08.

**PASS:** khóa/trình độ đã lưu; `T > 0`; Progress/History của A chưa có hoạt động; Statistics tải được đúng bộ lọc. Mốc Statistics được lấy sau khi đã đăng ký và thiết lập A.

### E2E-03 — Mở bài học và phát Listening thật

1. Trong Learner, mở **Khoa Final Demo - Greetings** qua lộ trình khóa học hoặc URL theo fixture.
2. Kiểm tra tiêu đề, nội dung và từ vựng; bấm **Từ tiếp theo**, rồi **Từ trước**.
3. Tới mục **Nghe**, bấm Play tại **Greetings listening**.
4. Nghe vài giây, kiểm tra thanh thời gian chạy rồi Pause.

**PASS:** nội dung đúng; chuyển từ được; nghe thấy audio và thời gian phát tăng. Nếu audio chưa tải do Internet, ghi rõ điều kiện này thay vì coi ảnh player là bằng chứng phát thành công.

**Lời dẫn:** “Học viên truy cập bài học đã xuất bản và phát tài nguyên nghe thực tế.”

### E2E-04 — Lưu từ và học Flashcard

1. Chọn một từ trong bài học, bấm **Lưu từ**; kiểm tra nút chuyển thành **Bỏ lưu từ**.
2. Mở `/vocabulary`, xác nhận từ vừa lưu có trong danh sách.
3. Bấm **Học → Lật thẻ → Đã nhớ → Về danh sách từ**.
4. Nhấn F5 trong cùng tab.

**PASS:** mặt sau hiển thị nghĩa của từ; bộ đếm **Đã nhớ (1)** giữ nguyên sau F5. Quan hệ lưu từ nằm trên máy chủ; trạng thái ôn Flashcard theo tài khoản trong phiên tab hiện tại. Giữ từ này và tab hiện tại để kiểm tra EXT-06.

### E2E-05 — Exercise 0 điểm vẫn hoàn thành Lesson

1. Quay lại bài Greetings, bấm **Đến bài tập cuối bài → Bắt đầu lượt làm mới**.
2. Kiểm tra Exercise không có đồng hồ đếm ngược.
3. Với câu **Hello means xin chào.**, cố ý chọn **Sai**.
4. Chờ **Đã tải/lưu đáp án từ máy chủ.**, bấm **Nộp bài**.
5. Ghi URL kết quả thứ nhất là `R1`.
6. Mở `/progress` → **Làm mới tiến độ**, rồi `/history` → **Làm mới lịch sử**.

**PASS:** Result **0/1**, **0%**, **ĐÃ HOÀN THÀNH**; Progress tăng từ **0/T lên 1/T**; History có một dòng Exercise và liên kết tới `R1`.

**Lời dẫn:** “Nộp bài tập cuối bài ghi nhận hoàn thành Lesson, kể cả khi điểm bằng 0.”

### E2E-06 — Làm lại giữ kết quả cũ, không cộng trùng tiến độ

1. Từ `R1`, bấm **Làm lại → Bắt đầu lượt làm mới**.
2. Chọn **Đúng**, chờ xác nhận lưu rồi bấm **Nộp bài**.
3. Ghi URL kết quả mới là `R2`; làm mới History và Progress.
4. Mở lại `R1`.

**PASS:** `R2` khác `R1`, điểm **1/1**, **100%**; History có hai dòng Exercise; `R1` vẫn **0/1**; Progress vẫn **1/T**.

**Lời dẫn:** “Mỗi lượt làm lại có kết quả riêng, nhưng một bài học chỉ tính hoàn thành lần đầu.”

### E2E-07 — Quiz khôi phục đáp án, hết giờ; Test nộp chủ động

Với Quiz:

1. Mở `/assessments`, tìm đúng **DEMO Quiz <ma-buoi>**, mở và bắt đầu.
2. Với câu **Hello means tạm biệt.**, chọn **Sai**; chờ xác nhận lưu.
3. Ghi URL `/attempts/<attemptId>` và thời gian còn lại, rồi F5.
4. Kiểm tra **Sai** vẫn được chọn; đồng hồ tiếp tục giảm.
5. Bấm **Về thông tin bài**, đăng xuất, đăng nhập lại A; mở lại URL lượt làm đã ghi. Hoàn tất trước hạn 120 giây để quan sát lượt đang làm.
6. Kiểm tra đáp án và đồng hồ, giữ trang mở tới khi hết giờ, không bấm Nộp bài.

**PASS Quiz:** đăng nhập lại không đặt lại thời hạn; đáp án được giữ; cuối cùng Result hiển thị **ĐÃ HẾT GIỜ**, **1/1**. Nếu thao tác đăng nhập quá chậm và đã hết giờ, mở lượt mới và ghi rõ lượt phát sinh; lấy lại mốc Statistics khi chạy lại toàn luồng.

Với Test:

1. Mở **DEMO Test <ma-buoi>**, bắt đầu.
2. Chọn **Hello**, chờ xác nhận lưu, bấm **Nộp bài** trước khi hết giờ.
3. Làm mới History và Progress.

**PASS Test:** có đồng hồ; Result **1/1**, **ĐÃ HOÀN THÀNH**. History của A có tổng bốn dòng cho phần demo chính: hai Exercise, một Quiz, một Test; Progress vẫn **1/T**.

### E2E-08 — Đối chiếu thống kê xuyên hệ thống

1. Trở lại Admin `/admin/statistics`, giữ bộ lọc **Demo English + Level UUID A1**.
2. Bấm **Làm mới thống kê**, so sánh ảnh/số liệu với E2E-02.

| Chỉ số | Trước E2E-03 | Sau E2E-07 | Chênh lệch mong đợi |
|---|---|---|---|
| Lượt làm Exercise | | | +2 |
| Lượt làm Quiz | | | +1 |
| Lượt làm Test | | | +1 |
| Lượt hoàn thành bài học lần đầu | | | +1 |

3. Ghi **Tổng người học toàn hệ thống**, đổi sang **Tất cả khóa học**, bấm **Áp dụng bộ lọc** và đối chiếu tổng.
4. Chọn lại Demo English, nhập Level UUID A1, sau đó đổi khóa học hoặc chọn Tất cả khóa học.

**PASS:** chênh lệch khớp bảng nếu chỉ có bốn lượt chính; tổng người học không thay đổi chỉ vì bộ lọc; đổi khóa học xóa Level UUID cũ, ô Level bị vô hiệu hóa khi chọn Tất cả khóa học. Các chỉ số trung bình dựa trên toàn bộ dữ liệu, nên không mặc định bằng 100%.

**Lời dẫn:** “Result được ghi tại Assessment, sau đó đồng bộ sang History, Progress và Statistics.”

### Các ca mở rộng

Chạy sau E2E-08. Các ca tạo thêm lượt làm/tài khoản hoặc đổi khóa học sẽ làm thay đổi số liệu so với mốc của tám ca chính.

#### EXT-01 — Validation và thông tin đăng nhập sai

1. Đăng xuất, mở `/register`; thử mật khẩu dưới 15 ký tự rồi thử xác nhận mật khẩu không khớp. Dùng email mới cho các lần thử.
2. Mở `/login`, nhập email A và mật khẩu sai.

**PASS:** báo lỗi phù hợp; không tạo thành công với dữ liệu đăng ký sai và không đăng nhập với mật khẩu sai. Đăng nhập lại A để chạy các ca tiếp theo.

#### EXT-02 — Phân quyền Admin

1. Khi đăng nhập Learner, nhập trực tiếp `/admin/users` trên thanh địa chỉ.

**PASS:** hiển thị **Bạn chưa có quyền quản trị.**, không hiển thị danh sách người dùng. Bấm **Về không gian học** để tiếp tục.

#### EXT-03 — Chặn và mở khóa tài khoản

1. Trong Admin `/admin/users`, tìm email A bằng **Tìm người dùng → Áp dụng**.
2. Bấm **Xem / sửa** đúng tài khoản, chọn **Trạng thái tài khoản: Đã chặn**, bấm **Lưu thay đổi**.
3. Learner F5 trang `/profile`, thử đăng nhập lại A.
4. Admin đổi lại **Hoạt động**, lưu; Learner đăng nhập lại.

**PASS:** lưu trạng thái thành công; A bị chặn không dùng được phiên/trang được bảo vệ hoặc đăng nhập; mở khóa cho phép đăng nhập lại. Không chặn tài khoản Admin đang dùng.

#### EXT-04 — Đổi khóa học giữ History và từ đã lưu

1. Learner mở `/setup`, chọn khóa học khác có trình độ khả dụng, lưu lựa chọn.
2. Mở `/history` và `/vocabulary`.
3. Mở lại URL Lesson Greetings.
4. Chọn lại **Demo English → A1** để chạy các ca sau.

**PASS:** History giữ bốn kết quả cũ và **Trình độ lúc làm bài** là UUID A1 ban đầu; từ đã lưu còn nguyên; khi đang ở khóa khác, Lesson Greetings hiển thị **Hãy chọn khóa học này trước khi mở bài.** Nếu không có khóa khác khả dụng, ghi BLOCKED cho ca này.

#### EXT-05 — Lần lưu được máy chủ chấp nhận cuối cùng ở hai tab

1. Với A, bắt đầu một lượt Exercise Greetings mới ở tab 1; sao chép cùng URL lượt làm sang tab 2 trong cửa sổ Learner.
2. Tab 1 chọn **Sai**, chờ xác nhận lưu.
3. Tab 2 chọn **Đúng**, chờ xác nhận lưu.
4. F5 tab 1, kiểm tra **Đúng** đã chọn rồi nộp bài.

**PASS:** tab 1 sau F5 đọc đáp án **Đúng** từ máy chủ; Result **1/1**. Thực hiện tuần tự, không sửa thêm đáp án ở tab cũ sau bước 3. Mỗi lần lưu thay thế toàn bộ bộ đáp án; không có hợp nhất theo câu giữa hai tab.

#### EXT-06 — Tách dữ liệu và Flashcard theo tài khoản

1. Đóng tab phụ của EXT-05, trở về đúng tab Learner đã đánh dấu **Đã nhớ (1)** tại E2E-04; ghi URL `R1` nếu chưa ghi.
2. Đăng xuất A; đăng ký B với email mới rồi đăng nhập B trong cùng tab.
3. Kiểm tra `/vocabulary` trống. Chọn **Demo English → A1**, mở Greetings và lưu cùng từ A đã ôn.
4. Mở `/vocabulary`, kiểm tra **Đã nhớ (0)**.
5. B mở URL `R1` của A.
6. Đăng xuất B, đăng nhập lại A trong cùng tab, kiểm tra `/vocabulary`.

**PASS:** B không thừa hưởng từ hay trạng thái ôn của A, không xem được Result của A; A vẫn **Đã nhớ (1)**. Có thể hiển thị lỗi/từ chối khi B mở Result của A; không yêu cầu một mã HTTP duy nhất cho bước này. Giữ cửa sổ/tab để bảo toàn sessionStorage trong lúc kiểm tra.

#### EXT-07 — Mobile và bàn phím

1. Mở DevTools, bật giả lập viewport **390×844**.
2. Kiểm tra Menu, Lesson, một lượt làm mới, History và Statistics ở cửa sổ tương ứng; thay đổi đáp án bằng bàn phím và xác nhận lưu.
3. Dùng Tab/Enter để điều hướng, mở Menu rồi nhấn Escape.

**PASS:** nút bấm và nội dung dùng được, không bị che; bảng rộng cuộn trong vùng bảng; Escape đóng Menu và trả focus về nút Menu. Ghi môi trường là Chromium viewport emulation, không ghi thiết bị thật.

#### EXT-08 — Mất mạng khi lưu, đọc trạng thái và thử lưu lại

1. A bắt đầu một lượt Exercise mới, mở DevTools → Network → **Offline**.
2. Chọn **Đúng**, chờ lỗi lưu; xác nhận **Đáp án mới chưa lưu.**
3. Chuyển về **Online**, giữ nguyên trang và đáp án đang chọn.
4. Bấm **Kiểm tra trạng thái máy chủ**. Việc đọc lại trạng thái không được tự xóa cảnh báo đáp án chưa lưu.
5. Bấm **Lưu lại đáp án**, chờ **Đã tải/lưu đáp án từ máy chủ.**, rồi nộp bài.

**PASS:** không báo lưu thành công khi mất mạng; GET thành công chưa đủ để xác nhận một đáp án chưa gửi; sau retry, Result **1/1**. Không F5 trong lúc đáp án chưa lưu. Ghi ca này là **mất mạng giả lập bằng DevTools**, không phải bằng chứng máy chủ trả 503.

#### EXT-09 — Import Excel/Word và điều kiện xuất bản Lesson

1. Admin vào `/admin/modules`, bấm **Tạo mới**: chọn Demo English, đặt tiêu đề `Manual Import <ma-buoi>`, nhập **Thứ tự** nguyên dương chưa dùng, lưu.
2. Vào `/admin/lessons`, tạo một Lesson trong Module đó, tên `Manual Import Lesson <ma-buoi>`, thứ tự 1, có nội dung, giữ bản nháp và chưa thêm từ vựng.
3. Mở `/admin/import` → **Vocabulary Excel**, chọn Lesson mới làm **Bài học đích**. Bấm **Tải mẫu .xlsx**, kiểm tra tải được `VocabularyTemplate.xlsx`.
4. Chọn file `docs/fixtures/vocabulary-valid.xlsx` trong checkout ([bản GitHub](https://github.com/KhoaTryHard/english-learning-platform/blob/450e1989da1fe7c4d87b310e13b9e0ecb4a68bfb/docs/fixtures/vocabulary-valid.xlsx)), bấm **Import file**. Kiểm tra **Import thành công**, **Đã tạo: 2**; mở `/admin/vocabulary`, lọc đúng Lesson để đối chiếu hai bản ghi và ID.
5. Import lại cùng file vào cùng Lesson. Kiểm tra **File đã bị từ chối**, **Đã tạo: 0**, hai ID cũ còn nguyên và không có bản ghi thêm.
6. Chuyển **Lesson Word**, chọn Module mới, **Thứ tự bài học: 2**; import `docs/fixtures/lesson-missing-title.docx` ([bản GitHub](https://github.com/KhoaTryHard/english-learning-platform/blob/450e1989da1fe7c4d87b310e13b9e0ecb4a68bfb/docs/fixtures/lesson-missing-title.docx)).
7. Xác nhận từ chối, Đã tạo 0 và Module vẫn chỉ có Lesson thứ tự 1. Giữ thứ tự 2, import `docs/fixtures/lesson-leading-empty.docx` ([bản GitHub](https://github.com/KhoaTryHard/english-learning-platform/blob/450e1989da1fe7c4d87b310e13b9e0ecb4a68bfb/docs/fixtures/lesson-leading-empty.docx)).
8. Xác nhận thành công, tạo một Lesson nháp mới; Module có hai Lesson.
9. Mở sửa Lesson thứ tự 1, thử bật **Xuất bản** và lưu khi chưa có Exercise sẵn sàng; F5 kiểm tra vẫn nháp.
10. Vào `/admin/assessments` → **Tạo bài mới**, tạo EXERCISE, chọn Demo English và đúng Lesson thứ tự 1, lưu. Thêm một câu Đúng / Sai có nội dung, điểm 1 và đáp án đúng; lưu câu hỏi, bật **Sẵn sàng nhận lượt làm mới**, lưu cấu hình.
11. Trở lại Lesson thứ tự 1, bật **Xuất bản**, lưu rồi F5 kiểm tra.

**PASS:** import đúng số lượng; toàn file lỗi không tạo một phần dữ liệu; bản ghi cũ giữ nguyên khi import trùng; Lesson chỉ xuất bản thành công sau khi Exercise đáp ứng điều kiện. Các file trong `docs/fixtures/` dùng cho kiểm thử; chúng không chứa thông tin đăng nhập.

#### EXT-10 — Statistics khi chưa có dữ liệu

1. Admin `/admin/courses` tạo khóa học `Manual Empty <ma-buoi>`, chưa thêm bài hoặc người học.
2. Tại `/admin/statistics`, chọn khóa này, để trống Level UUID, áp dụng bộ lọc.

**PASS:** số người học hiện tại, lượt hoàn thành và các lượt làm bằng **0**; tiến độ trung bình và điểm Quiz/Test trung bình là **Chưa đủ dữ liệu**. Tổng người học toàn hệ thống vẫn là tổng toàn hệ thống.

### Manual E2E Checklist

**Checklist ghi kết quả buổi demo.** Sao chép mẫu này sang ghi chú cục bộ cho từng lượt chạy. Dùng **CHƯA CHẠY**, **PASS**, **FAIL**, **BLOCKED**; ca mở rộng không thực hiện để CHƯA CHẠY. Không điền PASS từ kết quả tự động lịch sử.

| Thông tin buổi chạy | Giá trị thực tế |
|---|---|
| Người chạy / ngày giờ Asia/Saigon | |
| Mã buổi / project Docker | |
| Source commit / image tag | |
| Trình duyệt, phiên bản / viewport | |
| Learner A / Learner B | |
| Lesson ID / Quiz ID / Test ID | |
| Tổng số Lesson T / Result R1 / Result R2 | |

| Mã | Nội dung | Trạng thái | Thực tế / ảnh / URL / lỗi |
|---|---|---|---|
| E2E-01 | Đăng ký, đăng nhập, hồ sơ | CHƯA CHẠY | |
| E2E-02 | Setup và mốc ban đầu | CHƯA CHẠY | |
| E2E-03 | Lesson và audio thật | CHƯA CHẠY | |
| E2E-04 | Lưu từ, Flashcard | CHƯA CHẠY | |
| E2E-05 | Exercise 0 điểm, hoàn thành lần đầu | CHƯA CHẠY | |
| E2E-06 | Retake, History và không cộng trùng | CHƯA CHẠY | |
| E2E-07 | Quiz resume/timeout và Test nộp chủ động | CHƯA CHẠY | |
| E2E-08 | Statistics và bộ lọc | CHƯA CHẠY | |
| EXT-01 | Validation, đăng nhập sai | CHƯA CHẠY | |
| EXT-02 | Phân quyền | CHƯA CHẠY | |
| EXT-03 | Chặn / mở khóa | CHƯA CHẠY | |
| EXT-04 | Đổi khóa giữ lịch sử | CHƯA CHẠY | |
| EXT-05 | Hai tab | CHƯA CHẠY | |
| EXT-06 | Tách tài khoản, sở hữu Result | CHƯA CHẠY | |
| EXT-07 | Mobile, bàn phím | CHƯA CHẠY | |
| EXT-08 | Mất mạng và lưu lại | CHƯA CHẠY | |
| EXT-09 | Import và xuất bản | CHƯA CHẠY | |
| EXT-10 | Statistics chưa có dữ liệu | CHƯA CHẠY | |

Ưu tiên chụp Result **0/1**, Result làm lại **1/1**, History bốn lượt chính, Progress **1/T**, Quiz hết giờ, Statistics trước/sau và kết quả import từ chối. Khi có lỗi, ghi **bước xảy ra → mong đợi → thực tế → thời điểm → URL**, kèm ảnh đã che thông tin đăng nhập. Không đưa mật khẩu, cookie, CSRF token hoặc toàn bộ fixture/report thô vào ảnh/PR.

Kết thúc: chuyển Network về **Online**, thoát giả lập viewport nếu cần, mở khóa lại tài khoản thử nghiệm và đóng tab phụ. Giữ dữ liệu/volume để đối chiếu; dùng tài khoản và hậu tố mới cho buổi chạy sau.

## Tái chạy nghiệm thu đầy đủ

Cần JDK25 ở JAVA_HOME, Node24, Python với scripts/requirements-backlog.txt, Playwright Chromium. Dùng project TEST mới và subnet chưa dùng; runner từ chối project đã tồn tại, không xóa dữ liệu cũ.

```powershell
./scripts/verify-final.ps1 -Project khoa-backlog-demo-acceptance-<run-id> -SubnetPrefix 10.249 -ImageTag final-acceptance
```

Runner yêu cầu source đã commit và checkout sạch. Runner tạo PostgreSQL 17 riêng cho test transaction/service (port mặc định 5544, tùy chọn -TestPostgresPort), rồi chạy contract/tooling, Maven root và hai service độc lập, frontend check, image build, seed, core/precision LIVE, browser, crash/recovery/DLT/replay, paging/import và restore/restart. Chạy thủ công, không CI/CD. Root Maven có một readiness opt-in SKIPPED; các ca bắt buộc LIVE phải chạy, không coi skip là PASS. Listening dùng audio tổng hợp của repository, URL HTTPS raw.githubusercontent.com ghim commit; demo cần Internet để kiểm tra HEAD và phát audio. Allowlist host chỉ mở trong overlay demo. Raw reports/state chứa credentials giữ trong .tools, chỉ xuất artifact đã loại bí mật.

Fault probes chỉ bật qua infra/compose.final-faults.yaml và FINAL_TEST_FAULTS=1; demo bình thường tắt. Relay lease60 giây, event giữ nguyên ID/key/payload khi phát lại. Consumer retry1/5/30 giây rồi DLT; offset chỉ recover sau khi DLT publish thành công. Replay lấy record/key từ DLT, sửa nguyên nhân môi trường trước rồi phát lại nguyên payload. Payload conflict không tự sửa/ghi đè; giữ DLT để review. Không thêm endpoint nhận event giả hoặc SQL seed xuyên database.

Extra owner probe dùng TokenCodec thật. Runner chuẩn bị classpath/compile OwnerSourceProbe theo cùng source trước khi chạy paging; không xuất JWT/private key. Trước snapshot, runner dừng HTTP writer/scheduler, drain consumer tới broker end offset rồi dừng consumer. Restore so sánh mọi bảng public và constraints, gồm exercise_lesson; restart database được kiểm tra trước khi mở lại writer. Test snapshot restore vào DB TEST mới cùng cluster, không ghi đè DB đang dùng và không suy thành phục hồi đa máy.

## Dừng và phục hồi

```powershell
./scripts/khoa-local-demo.ps1 -Action stop -Project khoa-backlog-demo-final5-20261210
./scripts/khoa-local-demo.ps1 -Action start -Project khoa-backlog-demo-final5-20261210 -ImageTag final-20261210 -SubnetPrefix 10.248
```

Stop chỉ dừng container đúng project, giữ volume/credentials/fixture. Không dùng down-v/prune/reset. Evidence gắn source tree/image ID; chạy lại sau thay đổi phải lưu lượt mới. Kết quả kỹ thuật không thay peer review, merge hay chữ ký cá nhân.
