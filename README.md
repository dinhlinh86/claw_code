# claw_code

`claw_code` là plugin OpenClaw để làm code/file-ops với một bề mặt dùng hằng ngày gọn, đồng thời có thêm các action bridge sâu cho debug và maintainer work.

Public roadmap: see [`ROADMAP.md`](./ROADMAP.md).

## 1) Cho người đọc — plugin này làm gì?

### Nó là gì?
- một plugin OpenClaw-native
- có cửa chính là `claw_code`
- giữ lại vài sub-tool cũ cho compatibility/debug

### Dùng để làm gì?
- xem tổng quan repo/workspace
- route một prompt kỹ thuật vào phần phù hợp
- bootstrap một flow phân tích/kiểm tra ban đầu
- đọc, grep, list, edit file trong workspace
- khi cần thì bridge sâu hơn vào một **compatible local claw-code workspace**

### Cách dùng hằng ngày
Các action nên dùng đầu tiên:
- `summary`
- `route`
- `bootstrap`
- `read`
- `grep`
- `ls`
- `edit`

Ví dụ:

```text
Use claw_code with action=summary
Use claw_code with action=route prompt="review auth tool routing" limit=3
Use claw_code with action=bootstrap prompt="review auth tool routing" limit=3
Use claw_code with action=read path=README.md
Use claw_code with action=grep pattern="McpAuthTool" path=.
```

### Ghi chú về phần bridge sâu
Một số action sâu hơn như:
- `manifest`
- `setup-report`
- `command-graph`
- `tool-pool`
- `bootstrap-graph`
- `parity-audit`
- `flush-transcript`
- `turn-loop`
- `load-session`
- `exec-command`
- `exec-tool`

sẽ dùng `clawCodeRoot` để bridge vào một **compatible local claw-code workspace**.

Quan trọng:
- **không bắt buộc phải clone upstream `ultraworkers/claw-code`**
- có thể dùng:
  - fork của mình
  - snapshot mình tự vendor
  - mirror mình kiểm soát
  - volume mount trong Docker

## 2) Cho bot/OpenClaw — cách tự cài

### Requirements
- Node.js 22+
- Python 3.10+
- OpenClaw
- repo này (`claw_code`)
- nếu muốn dùng deep bridge actions: một `clawCodeRoot` trỏ tới **compatible local claw-code workspace**

### Install

```bash
git clone https://github.com/dinhlinh86/claw_code.git
cd claw_code
npm install
npm test
openclaw plugins install . --link
```

### Config
Thêm vào `plugins.entries.claw-code.config`:

```json
{
  "plugins": {
    "entries": {
      "claw-code": {
        "enabled": true,
        "config": {
          "workspaceRoot": "/path/to/workspace",
          "clawCodeRoot": "/path/to/compatible-claw-code-workspace",
          "pythonPath": "python3",
          "allowBash": false
        }
      }
    }
  }
}
```

### Tool allowlist gợi ý

```json
{
  "tools": {
    "profile": "coding",
    "alsoAllow": [
      "claw_code",
      "claw_bash",
      "claw_file_read",
      "claw_file_edit",
      "claw_glob",
      "claw_grep",
      "claw_ls"
    ]
  }
}
```

### Restart + verify

```bash
openclaw gateway restart
openclaw plugins inspect claw-code --json
```

Smoke test nhanh:

```bash
openclaw agent --session-id debug-claw-code-verify \
  --message 'Use tool claw_code. First action=summary. Then reply only TOOL_OK=yes/no and HEAD=<first heading line>.' \
  --thinking minimal \
  --timeout 120 \
  --json
```

### Docker có cài được không?
Có.

Cần:
- container có Node.js + Python + OpenClaw
- mount `workspaceRoot`
- nếu muốn deep bridge thì mount thêm `clawCodeRoot`

Tóm lại:
- **plugin install trong Docker:** được
- **deep bridge actions trong Docker:** được, nếu có mount compatible workspace
- **không cần clone upstream repo người khác trực tiếp**

### Nếu bot chỉ muốn install tối thiểu
- có thể cài plugin này trước
- để `clawCodeRoot` trỏ vào compatible workspace của chính mình sau
- file-ops local vẫn dùng được, còn deep bridge actions sẽ cần workspace tương thích để chạy
