# Demo và nghiệm thu MVP final local

Canonical; owner Khoa; last reviewed10/12/2026. Frontend Nginx, Gateway, User, Content, Assessment, Progress/Statistics, bốn PostgreSQL17 và Kafka thật. Production HOLD. [Kết quả actual](../verification.md).

## Chạy bản bàn giao

Cần Docker Desktop Linux containers đang chạy, Compose hỗ trợ !override/!reset, PowerShell7, OpenSSL. Image build dùng Node24/JDK25 trong Docker. Chuẩn bị RAM cho năm Java apps và broker; build tuần tự khi máy hạn chế RAM.

```powershell
$env:COMPOSE_PARALLEL_LIMIT='1'
./scripts/khoa-local-demo.ps1 -Action start -Project khoa-backlog-demo-final2-20261208 -ImageTag final-20261208 -SubnetPrefix 10.243
./scripts/khoa-local-demo.ps1 -Action status -Project khoa-backlog-demo-final2-20261208
```

Mở http://127.0.0.1:5173. Admin admin@example.com; password tại .secrets/admin_password trong checkout. Learner demo, IDs và passwordFile được ghi trong .tools/<project>-fixture.json. Secrets không đưa lên Git. Dùng đúng127.0.0.1 để phù hợp Origin/CSRF.

Project/subnet trên là stack đã nghiệm thu trên máy Khoa. Trên máy khác, kiểm tra network/routes rồi chọn project và subnet riêng. Các mạng dùng .0.0/24 đến .4.0/24 của prefix; không đổi subnet của project có dữ liệu. DB/Kafka không publish port; probe backend chỉ bind loopback. Không chạy fault suite đồng thời với demo/browser khác.

Seed Course/Level dùng owner seed mode; Learner/Module/Lesson/Exercise/Vocabulary được tạo qua API, seed lặp giữ IDs. Exercise0 điểm vẫn complete; retake có Result/History mới nhưng không tăng completion. Thử Admin User/Content/Assessment/Question, XLSX/DOCX và Statistics. Admin Level filter nhập UUID theo publicv0.1; backend kiểm thuộc Course. Flashcard là trạng thái ôn session theo tài khoản, không đồng bộ đa thiết bị.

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
./scripts/khoa-local-demo.ps1 -Action stop -Project khoa-backlog-demo-final2-20261208
./scripts/khoa-local-demo.ps1 -Action start -Project khoa-backlog-demo-final2-20261208 -ImageTag final-20261208 -SubnetPrefix 10.243
```

Stop chỉ dừng container đúng project, giữ volume/credentials/fixture. Không dùng down-v/prune/reset. Evidence gắn source tree/image ID; chạy lại sau thay đổi phải lưu lượt mới. Kết quả kỹ thuật không thay peer review, merge hay chữ ký cá nhân.
