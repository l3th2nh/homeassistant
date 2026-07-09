# HomeAssistant — Tích hợp tính năng tùy chỉnh

Dự án chứa các **custom integration** cho Home Assistant. Mỗi integration nằm trong
`custom_components/<domain>/` và có thể cài độc lập qua HACS (repo tùy chỉnh) hoặc chép tay.

## Các integration hiện có

### 🏠 Quản lý nhà (`quan_ly_nha`) — panel "Nhà tôi"

Bảng điều khiển thiết bị trong nhà, tự quản lý phòng — **không phụ thuộc dự án nào khác**.

**Tính năng:**
- Thêm mục **"Nhà tôi"** trên sidebar Home Assistant.
- **Quản lý phòng:** mỗi phòng là một tab; tạo / sửa / xóa phòng ngay trên giao diện.
- **Quản lý thiết bị theo phòng** với 3 loại, mỗi loại có nút điều khiển riêng:
  - **Công tắc** (`switch` / `light` / `input_boolean`) → bật/tắt.
  - **Quạt** (nhóm nút) → tự thêm/xóa các nút (Bật, Tắt, Đảo gió, Số 1...), mỗi nút gán 1 *scene*/thực thể bất kỳ trong HA — hợp với quạt điều khiển bằng hồng ngoại (IR).
  - **Điều hòa** (`climate`) → bật/tắt + thanh trượt nhiệt độ (kèm nhiệt độ hiện tại trong phòng).
- Đặt **tên hiển thị riêng** cho từng thiết bị, gán với entity trong HA.
- **Đồng bộ mọi nơi:** cấu hình phòng/thiết bị lưu ở máy chủ qua WebSocket
  (`quan_ly_nha/get` + `quan_ly_nha/save`) vào `.storage` → xem trên máy nào, điện thoại nào,
  kể cả truy cập từ xa, đều giống nhau.

## Cài đặt

### Cách 1 — HACS (khuyên dùng)
1. HACS → **Custom repositories** → thêm URL repo này, category **Integration**.
2. Tìm **"Quản lý nhà"** → Install.
3. Khởi động lại Home Assistant.
4. **Settings → Devices & Services → Add Integration** → tìm **"Quản lý nhà"** → thêm.
5. Mục **"Nhà tôi"** xuất hiện trên sidebar.

### Cách 2 — Chép tay
1. Chép thư mục `custom_components/quan_ly_nha/` vào `config/custom_components/` của HA.
2. Khởi động lại HA → thêm integration **"Quản lý nhà"** như bước 4–5 ở trên.

## Cấu trúc dự án

```
HomeAssistant/
├── custom_components/
│   └── quan_ly_nha/          # integration "Nhà tôi"
│       ├── __init__.py       # setup panel + lệnh WebSocket lưu/đọc cấu hình
│       ├── config_flow.py    # config flow 1 bước
│       ├── manifest.json
│       ├── panel.js          # giao diện panel (Web Component, Shadow DOM)
│       └── strings.json
├── hacs.json                 # metadata cho HACS
└── README.md
```

> Dự án này được tách ra từ dự án đo mực nước (DoBeNuoc) để phát triển độc lập:
> thêm/sửa tính năng HA ở đây, không ảnh hưởng tới firmware/cảm biến bên kia.
