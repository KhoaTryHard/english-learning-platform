# admin
Owner Hưng. Feature UI theo W3-05 v0.6. Components/hooks/api/types và tests được colocate khi có implementation; gọi owner endpoints qua Gateway. Không thêm endpoint giả hoặc mock không nhãn.

`/admin/assessments` quản lý Assessment/Question; `/admin/statistics` đọc sáu nhóm metric. Bộ lọc Level nhập UUID sau khi chọn Course, theo public API v0.1. Admin không gọi endpoint Level của Learner. Đổi Course xóa Level; backend kiểm mapping và giữ null khác 0. [Checkpoint W8 lịch sử](../../../../docs/evidence/w8-frontend.md).

Final API constraint (08/12/2026): Admin Statistics accepts an optional Level UUID after selecting Course. The frozen public API exposes Level listing to Learner only; Admin does not call that endpoint. Progress validates Course/Level membership and returns 400 for mismatches.
