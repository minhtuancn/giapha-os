# Runner riêng cho lượt đọc bản đồ nghĩa trang

Workflow **Cemeteries from the open map** (`.github/workflows/cemeteries.yml`) đọc
nghĩa trang Việt Nam từ OpenStreetMap qua dịch vụ QLever của Đại học Freiburg.
Dịch vụ này trả lỗi 403 cho máy của GitHub, nên workflow chạy trên một runner
của mình, gắn nhãn `giapha-map`.

Kho `minhtuancn/giapha-os` thuộc tài khoản cá nhân, nên runner đăng ký thẳng cho
kho này. Nó không dùng chung được với kho của tổ chức `vietkeynet` (như ZalGPS):
dự án đó cần runner riêng, đăng ký ở cấp tổ chức, trong một nhóm runner chỉ cho
các kho được phép.

## 1. Tạo CT trên Node99

Đặt trên ổ `ci-nvme256` (Lexar), không đặt trên ổ của host.

```sh
pct create 217 node100-shared500:vztmpl/debian-13-standard_13.1-2_amd64.tar.zst \
  --hostname runner-217-public --cores 2 --memory 3072 --swap 1024 \
  --rootfs ci-nvme256:20 --net0 name=eth0,bridge=vmbr0,ip=dhcp \
  --unprivileged 1 --features nesting=1 --onboot 1
pct start 217
```

Tên mẫu CT có thể khác: xem `pveam list node100-shared500`.
Lượt đọc cần chừng 1 GB RAM khi xử lý 64 MB ranh giới xã và chạy vài phút mỗi tháng.

## 2. Cài runner

Trong CT (`pct enter 217`):

```sh
apt-get update && apt-get install -y curl git ca-certificates gh
useradd -m runner && su - runner
mkdir actions-runner && cd actions-runner
```

Trên GitHub: kho giapha-os > Settings > Actions > Runners > New self-hosted runner,
chọn Linux x64 và làm theo các lệnh tải về ở đó. Khi chạy `config.sh`, thêm nhãn:

```sh
./config.sh --url https://github.com/minhtuancn/giapha-os --token <mã trên trang> \
  --name runner-217-giapha-map --labels giapha-map --unattended
exit
cd /home/runner/actions-runner && ./svc.sh install runner && ./svc.sh start
```

Mã đăng ký chỉ dùng được một giờ; đừng dán nó vào kho mã hay chat.

## 3. Cho phép workflow mở pull request

Settings > Actions > General > Workflow permissions: bật
"Allow GitHub Actions to create and approve pull requests". Không có mục này,
lượt đọc vẫn đẩy nhánh `data/cemeteries-…` nhưng không mở được pull request.

## 4. Giữ runner an toàn

Kho là công khai. Chỉ workflow này dùng nhãn `giapha-map`, và nó chỉ chạy theo
lịch hoặc khi bấm tay, không chạy cho pull request. Các workflow khác vẫn chạy
trên máy của GitHub. Trong Settings > Actions > General, giữ
"Require approval for all outside collaborators" để pull request từ người ngoài
không tự chạy.

## 5. Chạy thử

Actions > Cemeteries from the open map > Run workflow. Khi danh sách đổi, workflow
mở một pull request `data: cemeteries from the open map (ngày)` để xem rồi gộp.
