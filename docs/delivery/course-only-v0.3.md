# Đăng ký nhiều khóa học · 26/12/2026

Phiên bản ứng dụng kiểm tra là [e2cf12f](https://github.com/KhoaTryHard/english-learning-platform/commit/e2cf12f53f0117f547a08d93965670bc628b133a) trên `feature/learner-admin-ux-checklists`. Hợp đồng v0.3 đang ở trạng thái đề xuất. Kết quả tại đây áp dụng cho demo local. Việc nghiệm thu của thành viên và phát hành lên main vẫn cần quyết định riêng.

## Luồng người dùng

Học viên mở **Khóa học** và chọn **Đăng ký học**. Thẻ khóa đã đăng ký cho phép **Tiếp tục học**. Khi đổi khóa, từng tab giữ lựa chọn đang xem. Hồ sơ hiển thị số khóa đã tham gia. Sổ từ thuộc tài khoản. Lịch sử tìm theo khóa hoặc hoạt động, giữ riêng từng lần làm lại.

Admin lọc thống kê theo khóa hoặc chọn tất cả. Một tài khoản có thể thuộc nhiều khóa nhưng chỉ được đếm một lần trong tổng toàn hệ thống. Một khóa chưa có bài hiển thị **Chưa đủ dữ liệu**. Một người đã đăng ký nhưng chưa học góp 0% vào trung bình của khóa có bài.

## Tài liệu sử dụng

| Phạm vi | Tài liệu |
| --- | --- |
| Báo cáo | [Word](BaoCaoQLDA-v0.3.docx) · [PDF](BaoCaoQLDA-v0.3.pdf) |
| SRS, UC, AC và thiết kế | [Phần cập nhật W1–W3](https://docs.google.com/document/d/1GR_3zNqqqr9UxMyhrI86hjq8pFyEvDGs8CwFr-r4p1I/edit) · [Hồ sơ Drive](https://drive.google.com/drive/folders/1b7mO47Hh6Xq0PziRXpQxQQYBv8-kHjUP) |
| Kỹ thuật | [Kiến trúc](../architecture.md) · [ERD](../erd.md) · [Từ điển dữ liệu](../database.md) · [Nâng cấp và khôi phục](../contracts/course-enrollment-v0.3.md) |
| Truy vết | [65 thao tác](../traceability-v0.3.json) · [Trello](https://trello.com/b/q0Cyhale/) · [PB-03](https://trello.com/c/TABjUaUy) |
| Nghiệm thu | [Sheet nhóm](https://docs.google.com/spreadsheets/d/1z-j25JyhHCvzZO0KLYcMiOL7ImivRf7DtlujzqmOCrw/edit) · [Mẫu Excel](../ux-checklists/LinguaTrack-UX-Checklist.xlsx) · [Learner](../ux-checklists/learner-ux.html) · [Admin](../ux-checklists/admin-ux.html) |

Các hồ sơ đã chốt, biên bản, phiên bản API trước v0.3 và chứng cứ theo ngày giữ nguyên theo thời điểm lập. Sử dụng bản cập nhật cho các yêu cầu đã thay đổi. W3-05 vẫn dẫn tới file Figma không mở được bằng tài khoản kiểm tra. Phần đối chiếu UI dựa trên đặc tả cũ và màn hình chạy thật.

## Kiểm thử và chuyển đổi

- Java 25. Maven verify của User, Content, Gateway có 69 ca đạt, 1 ca có điều kiện bỏ qua. Assessment đạt 42 và Progress đạt 47. Frontend đạt 98 kiểm thử, lint và build. Kiểm tra hợp đồng đối chiếu 65 thao tác và 42 yêu cầu Postman.
- Khôi phục bản sao TOEIC trên cổng 5187. Áp dụng User V3, Content V4, Assessment V3 và Progress V2. Content giữ đúng V2 local test media. Hai lượt Quiz tạo hai kết quả mới và hai sự kiện v2. Lịch sử tăng từ 141 lên 143 bản ghi với 143 mã kết quả khác nhau.
- Kiểm tra Chromium máy tính trên bản sao. Learner CH-01–08, LT-02, LT-05, LS-02/03, HS-01/03. Admin TK-02/03/04/07, KH-07, XB-05. Mô phỏng riêng lỗi 503 cho TK-07. Kiểm tra đăng ký lặp qua API và đọc lại lịch sử, sổ từ trên giao diện.
- Dựng bộ dịch vụ chính từ bản sao mới của dữ liệu gốc. Đối chiếu số bản ghi và nội dung của 21 bảng nghiệp vụ, bỏ qua các trường đã loại bỏ và chuẩn hóa JSON của lượt làm và kết quả. Bảo toàn 31 tài khoản, 20 đăng ký, 5 khóa, 54 bài, 60 đề, 442 câu hỏi, 146 lượt làm gồm 5 lượt chưa nộp, 141 kết quả, 141 bản ghi lịch sử và 110 lần hoàn thành đầu.
- Cổng 5174 phục vụ bản dựng qua Nginx và cấu hình [Real Data](../../infra/compose.real-data.yaml). Kiểm tra cả 16 đường dẫn MP3 trả HTTP 200 với audio/mpeg. Track 102 phát được trong danh sách và Soạn bài. Cổng 5173 thuộc demo khác.
- Giao diện máy tính, dữ liệu thử và các cổng nêu trên là phạm vi kiểm tra. Chưa chạy lại toàn bộ bộ kiểm thử đa trình duyệt hay điện thoại. WD-04 và DE-01 vẫn cần xử lý riêng.

## Vận hành demo TOEIC trên máy nghiệm thu

Mở http://127.0.0.1:5174. Xem các container bằng `docker ps -a --filter label=com.docker.compose.project=khoa-backlog-demo-toeic-v03-210536`. Trên máy này có thể khởi động lại các container đã tạo với Docker Desktop. Khởi động cơ sở dữ liệu và Kafka trước, tiếp theo là User, Content, Progress, Assessment, Gateway và frontend. Chờ các dịch vụ sẵn sàng trước khi mở giao diện.

Giữ riêng các bản sao lưu và cấu hình chứa bí mật ngoài Git. Không chạy seed lại trên dữ liệu khôi phục. Khi cần quay lại, ngừng ghi, sao lưu phát sinh sau chuyển đổi và dùng đồng bộ bộ image và volume cũ. Không chạy mã cũ trên cơ sở dữ liệu mới.
