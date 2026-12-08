# admin
Owner Hưng. Feature UI theo W3-05 v0.6. Components/hooks/api/types và tests được colocate khi có implementation; gọi owner endpoints qua Gateway. Không thêm endpoint giả hoặc mock không nhãn.

`/admin/assessments` quản lý Assessment/Question; `/admin/statistics` đọc sáu nhóm metric. Bộ lọc Level chọn từ `/courses/{courseId}/levels` của Course đang chọn, không nhập UUID. Backend/Gateway phải cho phép Admin đọc endpoint này; lỗi nguồn/quyền hiển thị và có nút thử lại. Đổi Course xóa Level, thống kê vẫn gửi filter đến owner API và giữ null khác 0. [Checkpoint W8 lịch sử](../../../../docs/evidence/w8-frontend.md).
