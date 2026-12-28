# Đề xuất production — tách khỏi nghiệm thu đồ án

Trạng thái **HOLD**. Đồ án bàn giao MVP local; tài liệu này chưa cho phép triển khai, mua hạ tầng hoặc thay đổi dữ liệu production. Không đặt ngày cam kết. Dự án hiện không dùng CI/CD theo quyết định của Hưng; đề xuất không tự bật lại workflow.

| Thứ tự | Người phụ trách dự kiến | Đầu ra trước khi đi tiếp |
|---|---|---|
| 1 | Hưng cùng Khoa/Huy | Chốt đối tượng sử dụng, tải dự kiến, ngân sách, dữ liệu cần giữ, môi trường đích và người trực vận hành |
| 2 | Khoa, Huy | Chọn hạ tầng cho Gateway/4 service/frontend, 4 DB và Kafka; tính tài nguyên, network, lưu trữ và phương án nâng cấp/rollback |
| 3 | Khoa | Domain/TLS, cookie secure và Origin/CSRF đúng môi trường; secrets riêng, quyền tối thiểu, không dùng credentials demo |
| 4 | Huy, Khoa | Kafka retention/DLT/replay, quan sát publisher/consumer lag, backup định kỳ; thử restore sang cluster khác và ghi thời gian/mất dữ liệu thực tế |
| 5 | Hưng, Khoa, Huy | UAT trên staging tương đương đích; tải, bảo mật, browser/keyboard/audio, lỗi dependency và recovery có evidence |
| 6 | Cả nhóm | Review checklist vận hành, cảnh báo/log không chứa secrets, runbook sự cố, người nhận bàn giao; quyết định go/no-go được ghi nhận |
| 7 | Khoa phối hợp Huy | Phát hành version được duyệt, smoke đúng SHA, quan sát sau phát hành và rollback nếu tiêu chí không đạt |

Các ngưỡng hiệu năng, RPO/RTO và capacity cần được thống nhất từ nhu cầu thật ở bước1; chưa có số đo để cam kết. Các thử nghiệm Docker local và restore cùng cluster của đồ án không thay thế các tiêu chí production này.
