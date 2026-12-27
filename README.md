# PetCursor v2.1.0

A lightweight, customizable desktop pet cursor app for **macOS (Universal `arm64` + `x86_64`)** and **Windows (`win-x64`)**.

Forked and expanded from [SpaceX-Vision/CatCursor](https://github.com/SpaceX-Vision/CatCursor) (MIT License).

---

## Tính năng nổi bật (Highlights)

- **8 loài thú cưng có sẵn** (mặc định **Chó lạp xưởng / Dachshund**):
  - `Chó lạp xưởng (Dachshund)` · `Chó Golden Retriever` · `Chó nâu (Brown Dog)` · `Chó Pug`
  - `Mèo đen (Black Cat)` · `Mèo cam (Orange Cat)` · `Chuột Hamster` · `Thỏ xám (Grey Rabbit)`
- **10 kiểu mũ 3D xoay 360° + tư thế tai tự ép/nghiêng khi đội:**
  - `Mũ lưỡi trai`, `Mũ tai bèo`, `Mũ len`, `Mũ Noel`, `Vương miện`, `Mũ phù thủy`, `Mũ nồi`, `Tai nghe chụp tai`, `Vòng thiên thần`, `Mầm cây`
- **5 kiểu kính & mặt:** `Kính râm`, `Kính tròn`, `Kính tim`, `Má hồng`, `Không`
- **8 bộ phối sẵn (Presets)** + nút **`Ngẫu nhiên 🎲`** & tùy chỉnh màu phụ kiện.
- **Chỉnh dáng người (Proportions):** `Độ mũm mĩm`, `Cỡ đầu`, `Độ dài đuôi`, `Cỡ mắt`, `Độ dày viền`, cộng chế độ tự chỉnh màu lông / tai / mắt & chữ kêu.
- **Hiệu ứng VFX & Âm thanh tổng hợp (WebAudio SFX):**
  - Sóng & tia sáng khi click trái, dấu chân & sóng kép khi click phải, nổ tim & bóng thoại khi click giữa / double-click
  - Dấu chân khi chạy (paw trail), bụi khi chạy nhanh / cuộn trang, cảm xúc (`Zzz`, `♥`, `★`)
- **Âm thanh Native WAV (`AVAudioPlayer` trên macOS + `MediaPlayer` trên Windows):**
  - Kèm sẵn **23 file `.wav` clean-room MIT** (tự sinh bằng `Tools/gen_sounds.py`, không phụ thuộc WebKit/WebView2 autoplay):
    - Chó (`bark1..3`, `boof1..2`, `pant`, `dogsleep`) · Mèo (`meow1..4`, `mew1..2`, `purr`, `sleep`) · Hamster/Thỏ (`squeak1..2`) · Tương tác (`pat`, `pats`, `drop`, `roll`, `fall`, `rub`)
  - Đồng bộ tự động theo trạng thái (double-click, click giữa, xoa đầu, thả/húc cuộn len, ngủ, quay vui, dậy, ngã chóng mặt)
  - Hỗ trợ ghi đè bằng file `.wav` cá nhân trong thư mục **`Sounds/`** riêng (nút **Mở thư mục âm thanh riêng…** ngay trong tab `Hiệu ứng`)
- **Cuộn len đồ chơi bật/tắt 1 click** (mặc định **TẮT**, không tự hiện khi kéo chuột):
  - Nằm sẵn trên màn hình để thú cưng chạy tới húc/kéo chơi, 5 màu (`Vàng`, `Đỏ`, `Xanh dương`, `Hồng`, `Tím`)
  - Sắp xếp lớp chiều sâu 2.5D chuẩn: cuộn len ở phía trên màn hình nằm **dưới** thú cưng, phía dưới màn hình nằm **trước** thú cưng
- **5 kiểu con trỏ chuột** (mặc định **giữ con trỏ gốc hệ thống — tắt chấm đỏ**):
  - `Con trỏ gốc (tắt chấm đỏ)` · `Ẩn hết` · `Chấm trắng tối giản` · `Dấu chân nhỏ` · `Chấm laser đỏ`
- **Cửa sổ Cài đặt 4 tab native** (`Thú cưng` · `Ngoại trang` · `Hiệu ứng` · `Con trỏ`) trên cả **macOS (SwiftUI)** và **Windows (WinForms)**.

---

## Tải về / Download

Vào mục **Releases** của repo để tải bản dựng sẵn (tự động build qua GitHub Actions):
- **macOS (Universal Apple Silicon + Intel, macOS 14+):** `PetCursor-macOS-Universal.zip`
- **Windows (x64, single-file):** `PetCursor-Windows-x64.zip`
- **Checksums:** `SHA256SUMS.txt`

> Lưu ý trên macOS: app ký ad-hoc (không có chứng chỉ Apple Developer trả phí), nếu macOS chặn lần đầu hãy vào **System Settings → Privacy & Security → Open Anyway**, hoặc chạy `xattr -dr com.apple.quarantine /Applications/PetCursor.app`.

---

## Tự build / Build from source

### macOS
```zsh
./build.sh
```
Output nằm tại `dist/PetCursor.app` và file zip tương ứng trong `dist/`.

### Windows (PowerShell + .NET 8 SDK)
```powershell
.\Windows\build.ps1
```
Output nằm tại `dist/PetCursor-Windows-x64.zip`.

---

## Giấy phép / License

Phân phối theo giấy phép **MIT** — giữ nguyên ghi công gốc từ [SpaceX-Vision/CatCursor](https://github.com/SpaceX-Vision/CatCursor).
