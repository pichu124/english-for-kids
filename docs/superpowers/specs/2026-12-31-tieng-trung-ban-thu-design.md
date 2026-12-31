# Tiếng Trung cho người lớn: bản thử (giai đoạn 1)

**Mục đích.** Người Việt trưởng thành, bắt đầu từ số 0, học để giao tiếp; HSK mới (2026) làm khung. Bản thử để chủ dự án học thử rồi quyết định làm tiếp HSK 1–4.

**Phạm vi.** 5 bài phát âm + 5 bài HSK 1 đủ các bước; ôn cách quãng; luyện thanh điệu có đường cao độ; giọng đọc thu sẵn; học được khi mất mạng.
**Ngoài phạm vi.** Tra từ điển, thi thử, HSK 2–4, tài khoản, đồng bộ nhiều máy.
**Hỏng nếu:** phải đăng ký, giọng đọc sai thanh, chấm "đúng" thanh điệu khi thật ra không đo được, đụng tới tiến độ của bé trong Bix English.

## Cách làm
| Cách | Đánh đổi |
|---|---|
| Thêm vào app của bé | Một link, nhưng giao diện và báo cáo làm cho trẻ |
| **App riêng, chung kho mã (đã chọn)** | Dùng lại phần nền; phải tách phần dùng chung |
| Kho mới | Tự do, nhưng làm lại nhiều thứ |

## Quyết định
- Mã ở `zh/`, build vào `dist/zh/`. Bản thử mở ở `<tên miền>/zh/` nên lệnh cập nhật VPS cũ dùng được luôn. Đường dẫn tương đối, sau này trỏ tên miền riêng vào `dist/zh` là chạy.
- Service worker riêng (phạm vi `/zh/`); service worker của Bix bỏ qua `/zh/`. Dữ liệu lưu ở khoá `tiengtrung.v1`, không đọc hay ghi khoá `efk.*`.
- Dùng chung: `src/lib/dom.ts`, lõi nhận dạng giọng nói `src/shared/listen-core.ts`, phần cắt âm thanh của service worker.
- Màn hình dọc, chữ giản thể, giải thích tiếng Việt. Màu sặc sỡ chỉ dành cho 4 thanh.
- Nói: nhận dạng của trình duyệt (`zh-CN`) chỉ chấm **âm**, bỏ qua thanh, và nói rõ điều đó. Thanh điệu xem bằng đường cao độ tính ngay trên máy; bản ghi chỉ nằm trong bộ nhớ, không lưu, không gửi.
- Tập viết: Hanzi Writer (MIT), dữ liệu nét Arphic Public License 1999 (được phân phối kể cả thương mại, giữ nguyên tệp và kèm giấy phép).
- Nội dung trong `zh/content/*.json`; test kiểm: số âm pinyin = số chữ, câu chỉ dùng chữ đã học, pinyin khớp từ điển, có đủ bản thu.

## Một bài
Ôn từ đến hạn → hội thoại → từ mới (chữ, pinyin, Hán Việt, nghĩa) → ngữ pháp → luyện tập → nói → viết (bỏ qua được) → tổng kết.

## Thứ tự làm
Nội dung và test → phần nền → các bước bài học → phòng luyện thanh → giọng đọc → chơi thử tự động trên điện thoại → tài liệu.
