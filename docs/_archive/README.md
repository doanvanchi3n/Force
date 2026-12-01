---
title: Force — Bản gốc và lịch sử tinh gọn
status: archive
updated: 2026-12-01
tags: [force, archive]
---

# Bản gốc và lịch sử

Nguồn đang dùng là [[docs/00-index|Knowledge Index mới]]. Archive chỉ phục vụ truy vết/khôi phục, không tự có thẩm quyền thay contract hiện hành.

Phần tri thức đang đọc giảm từ **106 tài liệu Markdown xuống 15 tệp nguồn chuẩn**, giảm khoảng **85% dung lượng Markdown**. Số này không tính archive, asset HTML hoặc hạ tầng công cụ. Không dùng mức giảm dung lượng để suy mức hoàn thiện sản phẩm.

## Nội dung được giữ

- [Snapshot trước tinh gọn](drafts-and-superseded/vault-before-2026-12-01.tar.gz): **152 tệp trong repo và PDF đề xuất**, giữ nội dung/đường dẫn gốc tại thời điểm01/12. Gồm bài tuần1–3, nguồn/digest/import/claim/memlog research, PRD/BR/epic/story/architecture/reviews, hai bộ prototype, các bản `.working/`, team/board/template/ảnh/inbox và các điểm vào/cấu hình liên quan.
- [Manifest và ánh xạ](drafts-and-superseded/manifest.json): base commit, SHA-256/kích thước từng member, SHA archive, hướng xử lý và tệp thay thế. Nguồn không được chép thành hàng trăm note trong archive để Obsidian tiếp tục index; bản nén vẫn giữ đầy đủ.
- Thay đổi chưa commit có sẵn của `BUSINESS_RULES.md` nằm nguyên trong snapshot; bản active giữ14 BR và36 AC. Thay đổi có sẵn của `.obsidian/graph.json` được để nguyên trên máy, không bị thao tác tinh gọn ghi đè.

Các cây `docs/discovery/`, `knowledge/`, `planning/`, `team/`, `templates/`, `06-Planning/`, `prototype/` và đầu ra BMAD cũ được bỏ khỏi vùng đang đọc sau khi nội dung được hợp nhất hoặc lưu lịch sử. Template trống/ghi chú rỗng và review đã cũ không trở thành yêu cầu mới. Một bộ UX HTML được giữ tại `docs/03-ui-ux/prototypes/`; mọi sai khác DX vẫn còn mở.

Hạ tầng `.tools/`, `.agents/`, `_bmad/`, adapter/lock và scripts không bị dọn như tài liệu sản phẩm. `_bmad/render/` và upstream được giữ nguyên. Không sửa Issue/PR/GitHub Board hoặc bản Site đã xuất bản từ thao tác local này.

## Bổ sung khi chuẩn bị push

Khi đồng bộ GitHub ngày 01/12, `main` có thêm báo cáo review TV09 tại commit `9ad899d`, sau snapshot local ban đầu. Bản gốc giữ nguyên byte tại [review TV09](drafts-and-superseded/review-TV09-9ad899d.md.txt); checksum và commit nguồn nằm trong `publication` của manifest. Nhánh `olddate` lưu toàn bộ main cũ tại commit đó. Báo cáo là ý kiến review lịch sử, không tự chốt MSSV/QR/offline hoặc biến câu hỏi tình huống thành tỷ lệ no-show; contract active vẫn theo nguồn đã đối chiếu.

## Kiểm tra bản lưu

Chạy tại gốc repo; chỉ dùng thư viện chuẩn Python:

```bash
python3 - <<'PY'
from pathlib import Path
import hashlib, json, tarfile
folder = Path('docs/_archive/drafts-and-superseded')
manifest = json.loads((folder / 'manifest.json').read_text())
archive = folder / manifest['archive']['file']
assert hashlib.sha256(archive.read_bytes()).hexdigest() == manifest['archive']['sha256']
with tarfile.open(archive, 'r:gz') as tar:
    for row in manifest['files']:
        data = tar.extractfile(row['path']).read()
        assert len(data) == row['bytes']
        assert hashlib.sha256(data).hexdigest() == row['sha256'], row['path']
    proposal = manifest['proposal']
    data = tar.extractfile(proposal['member']).read()
    assert hashlib.sha256(data).hexdigest() == proposal['sha256']
print('Archive và mọi nguồn khớp checksum.')
PY
```

## Đọc lại đúng nguồn

Xem nhanh một nguồn mà không đưa lại note cũ vào vault:

```bash
tar -xOf docs/_archive/drafts-and-superseded/vault-before-2026-12-01.tar.gz docs/discovery/results/Week-2/TV04.md
```

Muốn đối chiếu cả nhóm nguồn, tạo một thư mục trống riêng ngoài vault rồi giải nén vào đó, không giải nén đè gốc repo. Đường dẫn PDF trong tar là `inputs/knowledge-vault-proposal.pdf`. Mỗi thay đổi nội dung trước snapshot có thể phục hồi từ archive, kể cả chưa nằm trong Git; không cần phụ thuộc file Downloads sau bàn giao.

## Những gì đã được kiểm chứng

Snapshot đã được so từng member với SHA trước khi bỏ nguồn cũ. Kiểm cuối đối chiếu 36 AC nguyên văn, 14 BR, 12 FR/6 NFR, 11 story/3 epic, 8 AD, 10 OQ, 8 DX, 15 component; kiểm liên kết tài liệu/asset prototype và tính nguyên vẹn file giữ lại. Đây là kiểm gói tài liệu, không test/build ứng dụng hoặc xác minh lại khảo sát/URL bên ngoài. Số lượng/độ gọn thực tế được ghi trong manifest sau kiểm cuối.
