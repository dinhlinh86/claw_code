# Claw Code

`claw-code` là plugin OpenClaw-native mở ra bộ tool `claw_code` và các tool tương thích `claw_*` để đọc workspace, tìm mã, review kỹ thuật, quan sát session bridge, và làm việc với một local claw-code workspace tương thích.

Phiên bản hiện tại: `4.0.0`

---

## Dành cho người dùng

### Nó dùng để làm gì?

`claw_code` là cửa chính để làm các việc kiểu:

- xem nhanh trạng thái workspace
- tìm file / grep nội dung / đọc file / sửa file
- review một vùng code theo prompt
- xem session bridge gần nhất
- kiểm tra plugin đang có gì, làm được gì

Nếu chỉ nhớ một điều, hãy nhớ câu này:

> **Bắt đầu bằng `claw_code`, không phải các sub-tool rời.**

---

## Các action nên dùng hằng ngày

### Daily surface

- `doctor` — preflight check, báo nhanh chỗ nào lệch
- `overview` — ảnh chụp nhanh workspace + bridge + gợi ý bước tiếp
- `capabilities` — liệt kê plugin hiện hỗ trợ gì
- `search` — tìm file, nội dung, command, tool
- `review` — review kỹ thuật theo prompt
- `sessions` — xem danh sách session bridge đã lưu
- `show-session` — xem chi tiết một session bridge
- `latest-session` — lấy session mới nhất
- `verify` — kiểm thử plugin / bridge
- `visualize` — xem mặt cấu trúc / đồ thị hỗ trợ

### Workspace actions

- `read`
- `grep`
- `ls`
- `edit`
- `glob`
- `bash` *(chỉ khi `allowBash=true`)*

### Compatibility tools giữ lại

- `claw_code`
- `claw_bash`
- `claw_file_read`
- `claw_file_edit`
- `claw_glob`
- `claw_grep`
- `claw_ls`

---

## Ví dụ dùng nhanh cho người dùng

```text
Use claw_code with action=doctor
Use claw_code with action=overview
Use claw_code with action=capabilities
Use claw_code with action=search query="auth"
Use claw_code with action=review prompt="review auth tool routing"
Use claw_code with action=latest-session
```

### Đọc / tìm / sửa trong workspace

```text
Use claw_code with action=read path=README.md
Use claw_code with action=grep pattern="McpAuthTool" path=.
Use claw_code with action=ls path=.
Use claw_code with action=edit path=README.md old_string="foo" new_string="bar"
```

### Khi cần bridge sâu hơn

```text
Use claw_code with action=summary
Use claw_code with action=commands
Use claw_code with action=tools
Use claw_code with action=show-command name="summary"
Use claw_code with action=show-tool name="McpAuthTool"
Use claw_code with action=route prompt="review auth tool routing" limit=3
Use claw_code with action=bootstrap prompt="review auth tool routing" limit=3
```

---

## Dành cho AI / agent / người cài đặt

### Mô hình hoạt động

Plugin này có 2 lớp:

1. **OpenClaw plugin front door**
   - đăng ký tool `claw_code`
   - giữ các tool tương thích `claw_*`

2. **Compatible local claw-code workspace bridge**
   - dùng cho các action bridge sâu hơn
   - thường trỏ vào một workspace Python tương thích qua `clawCodeRoot`

Nói ngắn:

- **front door** = plugin TS trong OpenClaw
- **bridge** = local workspace tương thích để chạy các deep actions

---

## Cài đặt

### 1. Build plugin

```bash
npm install
npm run build
```

### 2. Cài vào OpenClaw

```bash
openclaw plugins install /path/to/claw_code
openclaw plugins enable claw-code
```

### 3. Nếu đã cài từ trước

Thường chỉ cần:

```bash
npm run build
rsync -a /path/to/claw_code/ ~/.openclaw/extensions/claw-code/
openclaw plugins enable claw-code
```

Nếu cần, restart gateway để session mới nhận surface mới.

---

## Cấu hình plugin

`openclaw.plugin.json` hiện hỗ trợ các config chính:

- `workspaceRoot` — root mặc định cho file operations
- `clawCodeRoot` — local compatible claw-code workspace dùng cho Python bridge actions
- `pythonPath` — đường dẫn Python, mặc định `python3`
- `allowBash` — bật `action=bash` và `claw_bash`
- `enableAllTools` — reserved cho behavior mở rộng sau này

### Ví dụ config

```json
{
  "plugins": {
    "entries": {
      "claw-code": {
        "enabled": true,
        "config": {
          "workspaceRoot": "/home/ubuntu/.openclaw/workspace",
          "clawCodeRoot": "/home/ubuntu/.config/openclaw/.staging/claw-code",
          "pythonPath": "python3",
          "allowBash": false
        }
      }
    }
  }
}
```

---

## Prompt khuyến nghị cho AI / agent

### Nguyên tắc dùng prompt

AI nên:

- ưu tiên dùng `claw_code` trước
- bắt đầu bằng `doctor` / `overview` / `capabilities` nếu chưa rõ trạng thái
- dùng `search` trước khi review hoặc sửa lớn
- chỉ dùng `bash` khi thật sự cần và đã cho phép
- với thao tác thường ngày, ưu tiên `read`, `grep`, `ls`, `edit`

### Prompt mẫu 1 — khám phá workspace

```text
Use claw_code with action=overview, then action=search query="auth". Summarize the current workspace shape and suggest the next 3 useful actions.
```

### Prompt mẫu 2 — review kỹ thuật

```text
Use claw_code with action=review prompt="review auth tool routing and highlight correctness, safety, and maintainability issues".
```

### Prompt mẫu 3 — sửa file có chủ đích

```text
Use claw_code with action=read path=README.md, then action=edit to replace the outdated install section with the new OpenClaw plugin install flow.
```

### Prompt mẫu 4 — kiểm tra bridge

```text
Use claw_code with action=doctor, then action=capabilities. Tell me whether the plugin surface and bridge surface are both healthy.
```

### Prompt mẫu 5 — xem session gần nhất

```text
Use claw_code with action=latest-session, then action=show-session for the returned session id. Summarize what happened in that run.
```

---

## Notes cho maintainer

- `allowBash` mặc định nên để tắt
- daily surface là entrypoint ưu tiên cho agent
- các sub-tool `claw_*` giữ lại chủ yếu vì compatibility/debug
- nếu session hiện tại chưa thấy action mới, hãy mở session mới hoặc restart gateway

---

## Tóm gọn

Nếu bác là **người dùng**:
- hãy bắt đầu bằng `claw_code`
- dùng `overview`, `search`, `review`, `latest-session`

Nếu bác là **AI / agent / người cài đặt**:
- cấu hình đúng `workspaceRoot` + `clawCodeRoot`
- build + enable plugin
- prompt theo daily surface trước, rồi mới đi vào deep bridge

### Cài đầy đủ để dùng ngay (gồm cả bridge)

Clone repo này và cài plugin. Bản clone đã bao gồm compatible Python bridge trong thư mục `bridge/`; plugin sẽ **tự động tìm bridge bundled** sau khi cài, không cần đặt `clawCodeRoot` thủ công.

```bash
git clone https://github.com/dinhlinh86/claw_code.git
cd claw_code
npm install
npm run build
openclaw plugins install .
openclaw plugins enable claw-code
```

Thứ tự tìm bridge:

1. `clawCodeRoot` trong config
2. biến môi trường `CLAW_CODE_ROOT`
3. `bridge/` cạnh plugin đã cài
4. `~/.config/openclaw/.staging/claw-code` (tương thích bản cũ)

Chạy `doctor` và `overview` để xác nhận. Nếu OpenClaw không tự reload plugin, restart Gateway một lần.
