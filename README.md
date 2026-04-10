# claw_test — Phase 4

## Mục tiêu

`claw_test` là workspace cho giai đoạn 4 của dự án kế thừa từ `claw_code` mà bạn đang phát triển, cụ thể là line `v3.0.0` của repo:

- `https://github.com/dinhlinh86/claw_code`

Sau khi xem lại đúng bản `v3.0.0`, có thể xác định rằng `claw_code` không còn là một plugin file-op MVP đơn giản nữa. Nó đã hình thành tương đối rõ một mô hình sản phẩm riêng:

- **OpenClaw-native front door** ở phía plugin
- **compatible claw-code workspace bridge** ở phía backend/runtime sâu hơn

Vì vậy, Phase 4 không nên đi theo hướng thay dự án hiện tại bằng repo khác, mà nên đi theo hướng:

1. **chuẩn hóa lại kiến trúc của line v3 hiện tại**
2. **sau đó viết tiếp cho chức năng toàn diện hơn**, để học được nhiều hơn và tiến gần hơn tới một hệ hoàn chỉnh

---

## Bản chất của `claw_code v3.0.0`

Từ README, ROADMAP, plugin config, source và test của `v3.0.0`, dự án hiện tại có thể hiểu như sau.

### 1) Đây là một plugin OpenClaw-native
Plugin cung cấp các tool:
- `claw_code`
- `claw_bash`
- `claw_file_read`
- `claw_file_edit`
- `claw_glob`
- `claw_grep`
- `claw_ls`

Trong đó `claw_code` là cửa chính.

### 2) `claw_code` không chỉ là file-tools
Ở v3, `claw_code` đã có 3 lớp bề mặt sử dụng:

#### Everyday surface
Các action hướng tới dùng hằng ngày:
- `summary`
- `route`
- `bootstrap`
- `read`
- `grep`
- `ls`
- `edit`

#### Deep bridge surface
Các action bridge sâu vào compatible local workspace:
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
- `commands`
- `tools`
- `show-command`
- `show-tool`

#### Compatibility/debug surface
Ngoài cửa chính, vẫn giữ các sub-tool cũ cho compatibility/debug:
- `claw_bash`
- `claw_file_read`
- `claw_file_edit`
- `claw_glob`
- `claw_grep`
- `claw_ls`

### 3) Line v3 đã có định hướng sản phẩm riêng
Line v3 không còn là “plugin nhỏ để thử nghiệm” nữa.
Nó đã có chủ đích rất rõ:

- plugin phía trước phục vụ OpenClaw
- bridge phía sau dùng `clawCodeRoot`
- không bắt buộc phụ thuộc đúng một upstream repo
- có thể bridge vào:
  - fork riêng
  - mirror riêng
  - snapshot vendor
  - mounted workspace tương thích

Đây là một ý tưởng tốt và nên được giữ làm trục chính cho phase 4.

---

## Đã có gì tốt ở v3.0.0?

### Điểm mạnh đang có
- có `clawCodeRoot` riêng để bridge vào compatible workspace
- có phân tầng sử dụng khá rõ: everyday / debug / maintainer
- bash bị tắt mặc định và chỉ bật khi `allowBash=true`
- có kiểm tra path escape ra ngoài `workspaceRoot`
- `edit` đã có kiểm tra `old_string` phải unique
- đã có test cho các phần quan trọng:
  - path traversal
  - absolute path outside workspace
  - bash disabled/enabled
  - edit unique match
  - nhiều deep bridge actions

### Kết luận về v3
V3 đã là một **bridge product có định hướng**, không phải MVP rời rạc nữa.

---

## Vấn đề thật sự của v3

Vấn đề chính của v3 không phải là thiếu action, mà là **độ chín của kiến trúc nội bộ** chưa theo kịp bề mặt chức năng đã mở rộng.

### 1) Logic dồn quá nhiều vào `src/index.ts`
Hiện trong một file đang chứa gần như tất cả:
- config
- path resolution
- workspace safety
- file ops
- bash
- bridge CLI execution
- unified action routing
- tool registration

Điều này làm cho việc mở rộng tiếp sẽ ngày càng khó.

### 2) Bridge contract mới tồn tại ở mức ngầm hiểu
Hiện tại plugin giả định compatible workspace có những thứ như:
- `src/main.py`
- các action/command nhất định

Nhưng chưa có một compatibility contract thật rõ như:
- action nào là required
- action nào là optional
- version/capability nào đang support
- probe thế nào để biết workspace bridge có tương thích không

### 3) Safety mới ở mức nền
Hiện đã có sandbox path cơ bản, nhưng nếu muốn học nhiều hơn và làm toàn diện hơn thì phase 4 cần tiến thêm ở các điểm như:
- canonical path / symlink boundary
- file size guards
- binary detection
- error taxonomy rõ hơn
- bash classification tốt hơn mức boolean `allowBash`

### 4) Test bridge còn hơi giòn
Bản v3 test deep bridge thông qua workspace ngoài repo. Điều này dùng được cho hiện tại, nhưng về lâu dài nên có fixture hoặc compatibility harness rõ hơn.

---

## Hai nguồn tham khảo đã clone

### 1) `ultraworkers/claw-code`
- Repo: `https://github.com/ultraworkers/claw-code`
- Local: `/home/ubuntu/project/claw-code-upstream`

#### Học được gì từ repo này?
Nên học ở tầng:
- runtime safety
- permission enforcement
- parity thinking
- registry model
- observability
- file boundary / bash validation

#### Không nên làm gì?
- không nên bê nguyên repo này vào thay `claw_code`
- không nên biến phase 4 thành migration sang Rust-heavy runtime

### 2) `oh-my-agent`
- Repo: `https://github.com/first-fluke/oh-my-agent`
- Local: `/home/ubuntu/project/oh-my-agent-reference`

#### Học được gì từ repo này?
Nên học ở tầng:
- cách phân lớp agents / skills / workflows
- source-of-truth rõ ràng
- portability tư duy hệ thống
- cách chia daily surface và orchestration surface

#### Không nên làm gì?
- không nên lấy nguyên hệ của họ làm xương sống cho phase 4
- không nên lệch mục tiêu khỏi line `claw_code` hiện tại

---

## Kết luận chiến lược

### Chốt hướng
**Phase 4 nên tiếp tục line `claw_code v3.0.0`, không thay bằng dự án của người khác.**

Nhưng phase 4 cần được chia thành **2 việc lớn**, đúng theo mục tiêu “vừa chuẩn hóa vừa học để đi xa hơn”:

---

# PHASE 4 — Chia thành 2 nhánh công việc

## PHẦN 1 — Chuẩn hóa (stabilize + structure)

Đây là giai đoạn đầu của phase 4.

### Mục tiêu
- không phá product shape của v3
- không đổi tên action công khai nếu chưa cần
- chuẩn hóa kiến trúc nội bộ
- biến bridge thành một thành phần có hợp đồng rõ hơn
- tăng độ an toàn và độ tin cậy

### Những gì cần làm

#### 1. Tách kiến trúc khỏi `src/index.ts`
Cấu trúc đề xuất:

```text
src/
  config.ts
  result.ts
  errors.ts
  workspace-paths.ts
  bash.ts
  file-tools.ts
  bridge-cli.ts
  bridge-contract.ts
  action-registry.ts
  unified-tool.ts
  compat-tools.ts
  health.ts
  index.ts
```

#### 2. Chuẩn hóa bridge contract
Tạo khái niệm rõ ràng cho **compatible claw-code workspace**:
- required capabilities
- optional capabilities
- probe flow
- version/capability detection
- graceful failure khi workspace bridge không đủ chuẩn

#### 3. Tăng safety
- workspace boundary checks tốt hơn
- symlink / canonical path checks
- file size guards
- binary detection cơ bản
- phân loại lỗi rõ hơn
- cải thiện bash guard và lỗi trả về

#### 4. Cải thiện test strategy
- test từng module riêng
- tách unit test / bridge integration test
- làm fixture compatibility rõ hơn
- giảm phụ thuộc vào workspace ngoài repo theo kiểu ad-hoc

#### 5. Thêm health / doctor / report
Vì đây là bridge product, cần có cách chẩn đoán rõ:
- workspaceRoot OK?
- clawCodeRoot OK?
- Python OK?
- bridge actions nào available?
- capability nào thiếu?
- drift ở đâu?

### Kết quả mong muốn sau phần 1
- code dễ đọc hơn
- dễ test hơn
- bridge đáng tin cậy hơn
- có nền để mở rộng tiếp mà không rối

---

## PHẦN 2 — Viết tiếp chức năng cho toàn diện hơn

Đây là giai đoạn thứ hai của phase 4.

### Mục tiêu
Sau khi chuẩn hóa xong, không dừng ở mức “gọn hơn”, mà phải tiếp tục mở rộng để học sâu hơn và làm hệ hoàn chỉnh hơn.

### Tư tưởng của phần 2
- không chỉ học cách dọn code
- phải học cách phát triển tính năng ở mức hệ thống
- mở rộng có chọn lọc, dựa trên nền đã chuẩn hóa
- hấp thụ thứ hay từ upstream/reference, nhưng biến nó thành bản phù hợp với OpenClaw

### Hướng mở rộng chức năng đề xuất

#### A. Mở rộng core/runtime/bridge
Học từ `ultraworkers/claw-code`, nhưng áp dụng theo nhu cầu riêng:
- execution registry đơn giản hoặc vừa đủ
- runtime session flow rõ hơn
- session store / transcript lifecycle rõ hơn
- permissions rõ tầng hơn
- cache/index behavior tốt hơn
- observability/reporting tốt hơn

#### B. Mở rộng surface/UX/workflow
Học từ các dự án cùng hệ sinh thái như `oh-my-agent` / `oh-my-claudecode` theo tinh thần chọn lọc:
- tách rõ hơn everyday vs debug vs maintainer usage
- doctor/update/migration flow rõ hơn
- onboarding nhanh hơn
- canonical commands/actions rõ hơn
- workflow dùng hằng ngày mượt hơn

#### C. Làm sâu hơn ở lớp “bridge intelligence”
Đây là chỗ rất đáng học:
- action discovery
- capability-based routing
- compatibility matrix
- dynamic fallback nếu workspace bridge thiếu một số tính năng
- reporting giải thích vì sao action nào đó dùng được hoặc không

#### D. Cân nhắc thêm các mảnh chuẩn bị cho V5
Chưa cần làm hết, nhưng có thể chuẩn bị:
- workflow definitions
- optional agent/profile definitions
- task-ish execution state
- artifact/report lifecycle

### Kết quả mong muốn sau phần 2
- `claw_code` không chỉ gọn hơn mà còn mạnh hơn rõ rệt
- học được cả 2 mặt:
  - chuẩn hóa kiến trúc
  - phát triển chức năng hệ thống
- tạo tiền đề thật cho V5 OpenClaw-native hơn

---

## Tại sao phải chia V4 làm 2 phần?

Vì nếu chỉ làm “chuẩn hóa”, project sẽ đẹp hơn nhưng học chưa đủ nhiều.

Ngược lại, nếu nhảy ngay vào viết thêm chức năng khi kiến trúc còn dồn cục, thì sẽ rất nhanh rối.

Do đó, cách hợp lý nhất là:

1. **chuẩn hóa trước để tạo nền**
2. **mở rộng tiếp để học sâu và làm hệ đầy đủ hơn**

Đây cũng là cách để phase 4 vừa có giá trị kỹ thuật, vừa có giá trị học tập thực sự.

---

## Quyết định đề xuất cho Phase 4

### Giữ
- giữ line `claw_code v3.0.0` làm hạt nhân
- giữ mô hình OpenClaw-native front door + compatible bridge backend
- giữ phân lớp everyday / debug / maintainer

### Không làm
- không thay bằng nguyên repo `ultraworkers/claw-code`
- không thay bằng nguyên bộ `oh-my-agent`
- không rewrite toàn bộ từ đầu

### Sẽ làm
- chuẩn hóa nội bộ trước
- sau đó mở rộng tính năng để toàn diện hơn
- chủ động học từ upstream/reference thay vì sao chép máy móc

---

## Kết luận một câu

**Phase 4 nên là giai đoạn vừa “chuẩn hóa line v3 thành nền vững”, vừa “viết tiếp cho toàn diện hơn” — để học được nhiều hơn mà vẫn đi đúng trục sản phẩm của chính mình.**

---

## Bước tiếp theo nên làm ngay

1. chốt danh sách việc của **Phần 1: Chuẩn hóa**
2. chốt danh sách việc của **Phần 2: Toàn diện hóa chức năng**
3. dựng khung source mới trong `claw_test`
4. copy/rebuild line v3 vào khung mới
5. refactor trước, rồi mới mở rộng tính năng

