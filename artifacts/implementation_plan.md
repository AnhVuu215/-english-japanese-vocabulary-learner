# Kế hoạch Cải tiến phần Cài đặt (Settings)

Sau khi phân tích hiện trạng mã nguồn `Settings.tsx`, `App.tsx` (Frontend) và `server.ts` (Backend), dưới đây là kế hoạch chi tiết để nâng cấp toàn diện phần Settings, giúp người dùng có trải nghiệm cá nhân hóa sâu sắc hơn và bảo mật dữ liệu tốt hơn.

## User Review Required
> [!IMPORTANT]
> Vui lòng xem xét các đề xuất dưới đây và cho ý kiến. Nếu bạn đồng ý với hướng đi này, hãy "Approve" để mình bắt đầu triển khai ngay!

## Đề xuất Cải tiến

### 1. Về mặt Tính năng & Giao diện (Frontend)
- **Hiển thị cấu hình AI đang bị thiếu:** Backend hiện đang lưu một trường `aiLevel` (Trình độ AI: Beginner, Intermediate, Advanced) nhưng trên giao diện FE hoàn toàn chưa có chỗ để chỉnh. Mình sẽ thêm mục **AI Assistant Preferences** để người dùng chọn mức độ từ vựng/ngữ pháp khi AI giải thích từ.
- **Tùy chỉnh Theme Màu sắc (Theme Accent):** Ngoài chế độ Dark Mode, cho phép người dùng chọn màu chủ đạo (Accent Color) của app (Ví dụ: Indigo mặc định, Emerald, Rose, Amber, Ocean Blue). Khi đổi, toàn bộ nút bấm và biểu đồ sẽ đổi màu theo.
- **Tùy chỉnh Giọng đọc (Audio Preferences):** Thêm thanh trượt điều chỉnh tốc độ đọc (Speech Rate) để phù hợp với người mới học (đọc chậm) hoặc người đã quen (đọc nhanh).

# Kế hoạch Mở rộng Tính năng Cài đặt (Settings)

Trang Cài đặt hiện tại đang hoạt động mượt mà với tính năng lưu tự động (auto-save) và đa ngôn ngữ. Tuy nhiên, đúng như bạn nhận xét, số lượng tùy chỉnh hiện tại khá cơ bản và "ít đồ chơi".

Để làm cho ứng dụng thú vị, cá nhân hóa cao hơn và chuyên nghiệp hơn (mà KHÔNG lạm dụng AI), dưới đây là các đề xuất mở rộng tính năng Cài đặt. Bạn có thể chọn những tính năng bạn thích để mình bắt tay vào làm nhé:

## 1. Tùy chỉnh Giao diện Nâng cao (Advanced Appearance)
- **Hệ thống Theme Màu sắc (Color Palette)**: Cho phép chọn màu chủ đạo (Mặc định là Indigo, có thể thêm Rose Đỏ, Emerald Xanh lá, Amber Vàng, Violet Tím). Ứng dụng sẽ tự động đổi màu toàn bộ nút bấm và biểu đồ theo màu bạn chọn.
- **Phong cách Thẻ từ vựng (Card Style)**: Chọn kiểu thẻ khi học (Ví dụ: Kiểu bo góc hiện đại, kiểu viền khối Brutalism cá tính, hoặc kiểu kính mờ Glassmorphism).
- **Hình nền (Background Pattern)**: Thêm tùy chọn các họa tiết mờ đằng sau giao diện để app đỡ trống trải.

## 2. Hệ thống Âm thanh & Phát âm (Audio & Voice)
- **Tốc độ đọc (Speech Rate)**: Thanh trượt điều chỉnh tốc độ đọc âm thanh (Chậm 0.5x, Bình thường 1x, Nhanh 1.5x) - rất ## Phase 3: Sửa và Hoàn thiện Tính năng Smart Import

Tính năng Import tài liệu hiện tại đang gặp một số lỗi nghiêm trọng ở cả Frontend và Backend khiến luồng hoạt động bị đứt gãy. Mình đã phân tích và tìm ra các điểm nghẽn.

### Vấn đề hiện tại
1. **Mất kết nối Dữ liệu (Backend)**: Khi Smart Import gửi danh sách từ vựng lên Server để lưu, nó gửi biến tên là `word`, nhưng Server lại chờ một biến tên là `term`. Hậu quả là Server tưởng danh sách từ trống và tạo ra một Deck rỗng.
2. **Mất thông tin AI trích xuất**: Server hiện tại đang bị "hardcode" (code cứng) một số trường dữ liệu: mặc định lưu loại từ là "Từ vựng" và xóa trắng Câu ví dụ. Điều này làm lãng phí toàn bộ nỗ lực trích xuất của AI.
3. **Lỗi định dạng ảnh gửi lên AI**: Cú pháp gửi file ảnh/PDF lên Gemini API ở phiên bản mới `@google/genai` cần được cấu trúc lại một chút bằng mảng `parts` để tránh lỗi parse.
4. **AI trả về sai định dạng JSON**: AI thỉnh thoảng sẽ bị "ngáo" và trả về JSON có bọc Markdown (\`\`\`json) khiến Frontend không đọc được. Cần phải ép `responseSchema` cứng ở phía Backend.

### Đề xuất Giải pháp

#### 1. Sửa API Tạo Deck (Backend)
- Sửa lại `POST /api/decks` trong `server.ts`.
- Chấp nhận linh hoạt cả biến `term` (từ Flashcard) và `word` (từ Smart Import).
- Lưu giữ nguyên các giá trị mà AI đã dày công trích xuất như: `partOfSpeech`, `sampleSentence`, `pronunciation`.

#### 2. Củng cố API AI (Backend)
- Tại `/api/ai/smart-import/file` và `/api/ai/smart-import/url`, ép toàn bộ qua `responseSchema`.
- Chỉnh lại cú pháp truyền Ảnh/Tài liệu thành định dạng đa phương tiện chuẩn của `gemini-3.5-flash`:
```typescript
contents: [{ role: "user", parts: [{ inlineData: { ... } }, { text: prompt }] }]
```

#### 3. Cải tiến Frontend (`SmartImport.tsx` và `App.tsx`)
- Đảm bảo việc ánh xạ các trường (mapping) lúc gọi API được đồng bộ hoàn toàn với Backend.

> [!IMPORTANT]
> **Câu hỏi mở:** Mình sẽ để AI Tự động dịch các từ và câu ví dụ sang Tiếng Việt trong lúc trích xuất nhé?ts)**: Bật/Tắt tiếng "Ting" khi trả lời đúng, tiếng "Buzz" khi sai, tiếng lật thẻ (Card Flip Sound) tạo cảm giác cực kỳ "cuốn" giống Duolingo.

## 3. Cơ chế Học tập Thử thách (Study Mechanics)
- **Giới hạn thời gian (Time Limit)**: Thêm chế độ đếm ngược (Ví dụ: 10 giây/thẻ). Nếu hết giờ mà chưa nhớ ra thì tự động đánh dấu là Quên (Again) tạo cảm giác hồi hộp.
- **Thuật toán trộn thẻ (Shuffle Method)**: Chọn cách Flashcard xuất hiện (Ngẫu nhiên hoàn toàn, hay Ưu tiên những từ sai nhiều nhất).

## 4. Trò chơi hóa (Gamification)
- **Hệ thống danh hiệu (Badges)**: Bật/Tắt hiển thị danh hiệu khi đạt các mốc (Học liên tục 7 ngày, Nhớ được 100 từ...).

---

# Kế hoạch Tích hợp Tính năng Tra Từ Điển (Dictionary Integration)

Tính năng tra từ điển là một mảnh ghép cực kỳ hoàn hảo cho một ứng dụng học từ vựng. Dưới đây là 3 đề xuất tích hợp từ điển từ cơ bản đến nâng cao để bạn cân nhắc:

## 1. Trợ thủ Từ điển Nổi (Floating Dictionary Panel)
- **Hoạt động**: Thêm một thanh công cụ tìm kiếm nhanh (Quick Search bar) hoặc một nút "Sách từ điển" nhỏ luôn trôi nổi ở góc màn hình. Khi bạn bấm vào, một Panel nhỏ trượt ra cho phép gõ từ tiếng Anh/Nhật.
- **Tính năng**: 
  - Gọi API từ điển (Ví dụ: *Free Dictionary API* cho tiếng Anh hoặc *Jisho API* cho tiếng Nhật).
  - Trả về: Phát âm, Từ loại (Danh/Động/Tính từ), Giải nghĩa chi tiết, và Câu ví dụ.
  - **Nút "Thêm vào Flashcard"**: Ngay sau khi tra xong, có một nút "+ Add" để biến từ vừa tra thành 1 Flashcard tự động (không cần gõ lại tay).

## 2. Tra từ nhanh qua bôi đen (Highlight to Lookup)
- **Hoạt động**: Khi bạn đang đọc một câu ví dụ tiếng Anh/Nhật trong thẻ (hoặc bất kỳ đâu trên App) mà gặp từ khó, bạn chỉ cần **dùng chuột bôi đen** (highlight) chữ đó.
- **Tính năng**: Một Tooltip nhỏ (bóng bóng nhỏ) sẽ nhảy lên ngay trên đầu chữ đó hiển thị nghĩa tóm tắt. Khá giống với cách hoạt động của các tiện ích mở rộng như *eJOY* hay *Grammarly*. 

## 3. Tự động điền nghĩa (Auto-fill Dictionary) khi tạo bộ bài
- **Hoạt động**: Hiện tại trong Thư viện (Library), bạn phải gõ cả Từ và Nghĩa bằng tay.
- **Tính năng**: Thêm nút "Tự động dịch" hoặc "Tra từ điển". Bạn chỉ cần gõ danh sách từ tiếng Anh (VD: *apple, car, run*), hệ thống sẽ tự động gọi API từ điển để điền toàn bộ Nghĩa, Phiên âm, và Câu ví dụ mẫu vào cho bạn. Tính năng này giúp việc tạo Flashcard nhanh gấp 10 lần.

## 4. Tùy chọn nguồn Từ điển trong Settings
- Cho phép người dùng chọn nguồn từ điển ưa thích trong màn hình **Cài đặt**.
- Ví dụ tiếng Anh: *Cambridge, Oxford, Free Dictionary*. 
- Tiếng Nhật: *Jisho.org, Mazii*.

---

## 5. Về mặt Dữ liệu & Hệ thống (Backend)
- **Backup & Restore toàn diện (Full JSON Backup):** Hiện tại hệ thống mới chỉ cho Import/Export từ vựng dưới dạng CSV. Điều này làm mất đi lịch sử ôn tập (SRS), tiến độ học và các bộ bài (Deck). Mình sẽ viết thêm 2 API mới:
  - `GET /api/settings/backup`: Xuất toàn bộ CSDL (Decks, Words, StudyLogs, Settings) thành 1 file `.json`.
  - `POST /api/settings/restore`: Nhận file `.json` để khôi phục chính xác 100% trạng thái học tập cũ.
- **Cập nhật Schema MongoDB:** Thêm các trường mới vào `UserSettingsSchema`:
  - `themeColor`: String
  - `speechRate`: Number
  - `soundEffects`: Boolean
  - `timeLimit`: Number

---

## 🛑 User Review Required / Open Questions
> [!IMPORTANT]
> 1. Bạn có muốn mình triển khai toàn bộ, hay chỉ chọn ra một vài cái nổi bật (ví dụ: Theme màu sắc + Hiệu ứng âm thanh lật thẻ + Giới hạn thời gian)?
> 2. Về mặt giao diện, bạn muốn giữ nguyên kiểu **Cuộn dọc dài (như hiện tại)**, hay muốn chia nhỏ thành **Các Tab ở bên trái (Hồ sơ | Học tập | Giao diện | Dữ liệu)** để chuyên nghiệp hơn?
> 3. Có tính năng nào bạn muốn bổ sung thêm ngoài danh sách này không?

Hãy cho mình biết lựa chọn của bạn, mình sẽ thiết kế giao diện Settings cực kỳ đẹp mắt và viết logic Backend/Frontend cho các tính năng đó ngay lập tức!
