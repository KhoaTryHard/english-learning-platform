# Dữ liệu TOEIC để kiểm thử toàn hệ thống

Bộ `toeic-functional-v1` dành cho Docker local: User, Content, Assessment, Progress/Statistics, PostgreSQL và Kafka thật. Nội dung dựa trên sách/audio TOEIC Upgrade do người dùng cung cấp. Câu luyện tập, hướng dẫn ngữ pháp, bản dịch từ và ví dụ được biên soạn riêng; không phải câu hỏi/đáp án chính thức của ETS. Tài khoản và hoạt động học là mô phỏng.

## Dữ liệu bàn giao

Thư mục `.local/real-data` chứa `seed-data.json`, `sources.json`, `course-levels.json`, `reviewed-reading.json`, `media/`, `imports/`, checkpoint và báo cáo. Bộ JSON có 3 khóa, 9 trình độ, 12 module, 48 bài, 480 mục từ vựng theo bài, 57 assessment và 438 bản ghi câu hỏi. Quiz/Test tái sử dụng câu trong ngân hàng 288 câu của các Exercise để ôn tập. Từ vựng gồm từ trong đoạn nguồn và từ mở rộng; có thể lặp lại giữa các bài.

45 bài đang xuất bản; 3 bài được giữ ẩn để kiểm thử. Mẫu số Progress hiện hành bao gồm cả bài ẩn: nhóm hoàn thành đã làm đủ 16 bài trước khi bài cuối được ẩn lại. Retake không tăng số bài hoàn thành. Dữ liệu không giả lập số điểm TOEIC 10–990 hoặc cấu trúc đề thi 200 câu.

130 MP3 được kiểm kê bằng checksum, 16 track được gắn với các checkup đã chọn ở Part 3/4. File local và văn bản trích từ tài liệu không được commit/push lên repository công khai. Bản JSON, các file nguồn đã soát và audio được bàn giao riêng trên máy. Một checkout Git mới cần sao chép gói local này trước khi chạy; không tự coi OCR thô là nội dung đã kiểm chứng.

Nguồn internet: [ETS](https://www.ets.org/toeic/about/listening-reading.html), [IIBC](https://www.iibc-global.org/english/toeic/test/lr/about/format.html). [Tatoeba](https://tatoeba.org/en/downloads) được nghiên cứu điều kiện sử dụng, nhưng v1 không nhập câu từ nguồn đó. British Council trả HTTP 403, không được dùng làm bằng chứng xác minh nội dung.

## Chạy

Dùng nhánh `version/20261219-161943-real-data-seed`. Giải nén thư mục `real-data/` trong gói `TOEIC-system-seed-v1.zip` vào `.local/real-data/` của repository trước khi chạy.

Yêu cầu Docker Desktop Linux, PowerShell 7, Python/uv và các điều kiện của [demo local](khoa-local-demo.md). Tạo môi trường Python một lần:

```powershell
uv venv .tools/realdata-venv
uv pip install --python .tools/realdata-venv/Scripts/python.exe -r scripts/requirements-real-data.txt
./scripts/seed-real-data.ps1 -Action all
```

`all` sử dụng gói đã giải nén nếu có `seed-data.json`, kiểm checksum, build, khởi động stack riêng, bootstrap Admin, nạp Course/Level, nạp nội dung/người học và kiểm chứng. **Team nhận gói ZIP không cần sách hoặc đường dẫn nguồn trên máy người tạo.** Chỉ khi biên soạn lại bằng `prepare` mới cần tài liệu gốc, mặc định ở `D:/University/nam3_ki2/C3`; đổi bằng `-SourceDir`. `-DataDir` trỏ tới thư mục gói local. Mật khẩu test được sinh riêng trên máy mỗi người.

Frontend: **http://127.0.0.1:5174**. Gateway: `127.0.0.1:18090`. Project: `khoa-backlog-demo-realdata`. Stack dùng volume riêng và subnet `10.253.0.0/24` đến `10.253.4.0/24`; đổi prefix trước lần khởi tạo đầu bằng `-SubnetPrefix`. Database/Kafka không publish port. Cổng/subnet xung đột sẽ làm startup thất bại, không tự dừng stack khác.

```powershell
./scripts/seed-real-data.ps1 -Action prepare # chỉ tạo/kiểm tra gói dữ liệu
./scripts/seed-real-data.ps1 -Action seed    # nạp hoặc tiếp tục từ checkpoint, rồi verify
./scripts/seed-real-data.ps1 -Action verify  # chỉ kiểm tra dữ liệu nghiệp vụ
```

Chạy seed tuần tự. Giữ checkpoint và file mật khẩu. Mã nghiệp vụ ổn định và idempotency key giúp phục hồi sau mất phản hồi; dữ liệu thay đổi ngoài dự kiến được báo lỗi. Thay phiên bản dataset cần project mới, không ghi đè dữ liệu cũ. Không có lệnh reset/xóa database tự động. Kiểm chứng tạo phiên đăng nhập và báo cáo local, không tạo nội dung hoặc lượt làm mới.

## Tài khoản và kịch bản

Admin: `admin@example.com`, mật khẩu tại `.secrets/admin_password`.

| Learner | Trạng thái ban đầu |
|---|---|
| `realdata-01` đến `realdata-05` | Chưa chọn khóa/trình độ |
| `realdata-06` đến `realdata-10` | Đã thiết lập, chưa học |
| `realdata-11` đến `realdata-15` | Hoàn thành 3 bài, có từ đã lưu và Quiz |
| `realdata-16` đến `realdata-20` | Hoàn thành 16 bài, có Quiz/Test |
| `realdata-21` đến `realdata-25` | Làm lại, đổi trình độ, Quiz hết giờ, Exercise đang làm |
| `realdata-26` đến `realdata-30` | Bị khóa |

Tất cả email có hậu tố `@example.com`. Mật khẩu riêng lưu trong `.secrets/khoa-backlog-demo-realdata-learners.json`, khóa `learner-01` đến `learner-30`. Không đưa mật khẩu/cookie vào báo cáo hoặc Git. Tài khoản chia luân phiên ba khóa. Mốc thời gian là thời điểm runner thực sự gọi API; không backdate lịch sử.

Baseline: 145 lượt làm, gồm 140 lượt kết thúc và 5 Exercise đang làm. Lượt kết thúc gồm 115 Exercise, 20 Quiz (5 timeout) và 5 Test; 110 completion duy nhất. Nhóm hoàn thành có cả người điểm 0 vì quy tắc hệ thống hiện hành không yêu cầu ngưỡng điểm để hoàn thành bài.

Sau khi anh tự thao tác, một số kiểm tra baseline có thể báo sai lệch đúng dự kiến. Giữ báo cáo ban đầu; dùng project mới để kiểm tra lại baseline thay vì xóa hoạt động của anh.

## Audio local và kiểm thử

`LOCAL_MEDIA_ENABLED` mặc định `false`. Overlay riêng bật tính năng; Content và Nginx cùng mount thư mục MP3 chỉ đọc. URL duy nhất được cho phép là `/seed-media/toeic-upgrade/track-NNN.mp3`. Các URL ngoài vẫn phải qua kiểm tra HTTPS/host hiện có. Migration V2 mở rộng constraint URL; không sửa V1. Không có chức năng upload file tùy ý.

```powershell
.tools/realdata-venv/Scripts/python.exe scripts/test_real_data.py
cd frontend
npx playwright test --config playwright.real-data.config.ts
```

Runner đối chiếu số câu/từ, trạng thái xuất bản, điểm, History/Result, completion từng học viên, thống kê từng khóa, tài khoản khóa, cách ly lượt làm, audio HEAD/Range và đường dẫn mất file. Chờ đồng bộ Kafka tối đa 60 giây. Báo cáo `verification-*.json` chỉ PASS khi toàn bộ quy trình kết thúc. Playwright kiểm tra trang thật và MP3 giải mã/phát/tua; không dùng mock API.

`imports/` có 48 XLSX từ vựng hợp lệ, DOCX bài học hợp lệ và hai file lỗi để kiểm thử từ Admin. Khi thử import thành công bằng tay, chọn bài/module thử nghiệm riêng để giữ baseline.
