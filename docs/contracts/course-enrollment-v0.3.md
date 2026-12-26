# Đăng ký theo khóa học từ v0.3

## API

Các ứng dụng dùng chung tiền tố `/api/v1`. Cần nâng cấp đồng thời gateway, giao diện và bốn dịch vụ.

- `PUT /me/learning-setup` nhận duy nhất `courseId`. Khóa học phải được xuất bản. Đăng ký lại cùng khóa giữ nguyên tiến độ.
- `GET /me/learning-setup` trả khóa ưu tiên, thời điểm cập nhật và danh sách `enrollments`. Mỗi phần tử chỉ chứa `courseId`.
- `GET /admin/statistics` cho phép lọc theo `courseId`. Các khóa khác của cùng học viên được truyền trong mảng UUID `otherCourses` của API nội bộ.
- Khi bắt đầu làm bài, Assessment kiểm tra đăng ký đúng khóa và trạng thái xuất bản. Bài đang làm giữ nguyên câu hỏi, đáp án và hạn nộp.

## Nâng cấp

1. Dừng tiếp nhận bài làm mới. Chờ outbox gửi hết sự kiện và đối chiếu với lịch sử đã xử lý.
2. Sao lưu cả bốn cơ sở dữ liệu, media và cấu hình. Thử khôi phục vào các volume riêng trước khi cập nhật bản chính.
3. Dùng đúng lịch sử Flyway V2 của Content đã chọn khi khởi tạo. Áp dụng User V3, Content V4, Progress V2 và Assessment V3. Khởi động Progress trước Assessment.
4. Kiểm tra số học viên, lượt đăng ký, tiến độ, lịch sử, điểm số và các bài đang làm. Kiểm tra kết quả mới đi qua `assessment.completed.v2` đúng một lần. Giữ topic v1 và schema cũ để xử lý bản ghi gửi lại.
5. Chỉ mở lại giao diện khi các dịch vụ hoạt động và kết quả đối chiếu khớp. Nếu nâng cấp thất bại, dừng bộ dịch vụ mới và khôi phục đồng bộ cả bốn database cùng bộ image trước nâng cấp. Không chạy bản cũ trên database đã chuyển đổi.
