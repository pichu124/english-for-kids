# Cài Bix English lên VPS InterData

Máy: VPS InterData đặt tại Việt Nam, IP `<IP máy chủ>`, Ubuntu 24.04, Node 22, Caddy 2.6, giờ máy +07. Trên máy đã có hai app: CASA Mầm non (`casa-school.duckdns.org`) và Chăm sóc lead (`casa-lead.duckdns.org`). Caddy lo HTTPS cho cả hai. Thông tin máy lấy từ `pichu124/casa-mamnon` (`docs/MAY-CHU-THU-INTERDATA.md`) và `pichu124/pichu124-casa-lead` (`docs/TRIEN-KHAI.md`).

Bix English chạy **bên cạnh**, không đụng gì của hai app kia:

| | CASA Mầm non | Chăm sóc lead | Bix English |
|---|---|---|---|
| Người dùng chạy | `casa` | `casa` | **`bix`** (riêng, không có sudo) |
| Mã | `/opt/casa-mamnon` | `/opt/casa-lead` | `/opt/bix-english` |
| Phục vụ | dịch vụ `casa-mamnon`, cổng 3000 | dịch vụ `casa-lead`, cổng 8100 | **không có dịch vụ, không mở cổng**: Caddy trả thẳng tệp tĩnh qua liên kết `/var/www/bix-english` |
| Các bản đã build | | | `/var/www/bix-releases` (giữ 3 bản gần nhất) |
| Dữ liệu trên máy chủ | `/var/lib/casa-mamnon` | `/var/lib/casa-lead` | **không có**: tiến độ của bé nằm trên tablet |
| Sao lưu, cron | có | có | **không cần** |
| Tên miền | `casa-school.duckdns.org` | `casa-lead.duckdns.org` | `bix-english.duckdns.org` (tạm). **Trước khi phát rộng** chuyển sang tên miền con của trường: mục 7 |
| Tệp Caddy | | `/etc/caddy/sites/casa-lead.caddy` | `/etc/caddy/sites/bix-english.caddy` |

Chỗ chung duy nhất là Caddy. Tệp `/etc/caddy/Caddyfile` đã có dòng `import /etc/caddy/sites/*.caddy`, nên app này dùng **tệp riêng**. Không sửa tệp chính, không đụng tệp của app khác.

**Cách làm:** đăng nhập bằng `ssh casa@<IP máy chủ>` (người dùng có sudo), rồi **dán từng dòng một**. Chờ dấu nhắc hiện lại rồi mới dán dòng tiếp: dán cả khối một lúc dễ hỏng mà không báo lỗi.

> **Lưu ý:** máy này sẽ chuyển sang **đứng tên trường** và chứa dữ liệu thật của trẻ. Bix English là trang tĩnh, không chạy dịch vụ, không mở cổng mới, không giữ dữ liệu. Phần có rủi ro duy nhất là lúc **build**: `npm ci` tải mã của vài chục gói từ Internet và chạy trên máy. Vì vậy Bix build bằng người dùng riêng `bix` (mục 1): lỡ một gói có mã độc, nó cũng không đọc được dữ liệu của trẻ, không có sudo, không sửa được hai app kia.

## 0. Chuẩn bị (không cần vào VPS)

1. **Đưa mã vào `main`.** Máy chủ chỉ lấy nhánh `main`, giống luật của hai app kia. Việc làm xong được gộp từ nhánh làm việc vào `main` bằng pull request.
2. **Giọng đọc phải đủ.** Chỉ cập nhật máy chủ khi các tệp giọng đọc (`public/audio`, khoảng 9.000–12.000 tệp mp3, 110–150 MB) đã tạo xong **và đã commit** cùng `public/audio/manifest.json`. Script cập nhật tự kiểm: câu nào trong manifest thiếu tệp mp3 là dừng, trang vẫn chạy bản cũ.
3. **Tên miền tạm:** vào https://www.duckdns.org bằng tài khoản đã tạo `casa-school`, thêm tên `bix-english`. Ô "current ip" điền `<IP máy chủ>`, bấm **update ip**.
   Tên này chỉ để thử. **Tiến độ của bé gắn với tên miền**: đổi tên miền sau khi các gia đình đã dùng thì bé mất tiến độ, trừ khi bố mẹ sao lưu rồi khôi phục. Nên chuyển sang tên miền của trường (mục 7) **trước khi** phát cho nhiều gia đình.

## 1. Người dùng riêng `bix` (làm một lần)

```bash
sudo adduser --system --group --home /home/bix --shell /usr/sbin/nologin bix
```

`--system`: không có mật khẩu, không đăng nhập ssh được, không thuộc nhóm `sudo`. Chỉ chạy được qua `sudo -u bix` từ người dùng có sudo.

Kiểm `bix` **không** đọc được dữ liệu của trẻ:

```bash
sudo -u bix ls /var/lib/casa-mamnon /var/lib/casa-lead
```

Phải ra hai dòng `Permission denied`.

```bash
sudo -u bix find /var/lib/casa-* /opt/casa-* /home/casa -readable -type f \( -path '/var/lib/*' -o -name '.env*' \) 2>/dev/null | head
```

Phải **không in gì**. Lệnh này tìm tệp dữ liệu trong `/var/lib/casa-*` và tệp bí mật `.env` mà `bix` đọc được. Nếu có in ra tệp nào: đừng tự đổi quyền tệp của app khác; báo người lo casa-mamnon để siết quyền thư mục đó (thường là `chmod o-rwx`, dịch vụ chạy bằng chủ thư mục nên không ảnh hưởng).

Không thêm `bix` vào nhóm `casa` hay `sudo`.

## 2. Chuyển từ cách cài cũ (máy đang chạy bằng `casa`)

Cách cũ: kho mã `/opt/bix-english` và thư mục web `/var/www/bix-english` thuộc `casa`, cập nhật bằng `~/cap-nhat-bix.sh`. Cách mới: cả hai thuộc `bix`; `/var/www/bix-english` thành **liên kết** tới bản đang chạy trong `/var/www/bix-releases`.

```bash
sudo chown -R bix:bix /opt/bix-english
sudo mkdir /var/www/bix-releases
sudo mv /var/www/bix-english /var/www/bix-releases/ban-cu
sudo chown -R bix:bix /var/www/bix-releases
sudo chmod -R u=rwX,go=rX /var/www/bix-releases
sudo -u bix ln -s ban-cu /var/www/bix-releases/hien-tai
sudo ln -s /var/www/bix-releases/hien-tai /var/www/bix-english
curl -sI https://bix-english.duckdns.org/ | head -1
```

Dòng cuối phải ra `HTTP/2 200`: trang vẫn chạy đúng bản cũ, giờ qua liên kết. Giữa dòng `mv` và dòng `ln -s` cuối, trang báo lỗi vài giây; tablet đã cài app vẫn chạy bình thường vì app chạy được không cần mạng.

Vì sao bản cũ được giữ lại thành `ban-cu`: lần cập nhật đầu tiên dùng nó để không chép lại ~10.000 tệp mp3 (xem mục 4), và để quay lui được nếu bản mới hỏng.

Lấy mã mới (có script cập nhật mới) và cài script:

```bash
sudo -u bix -H git -C /opt/bix-english pull --ff-only origin main
sudo install -o root -g root -m 755 /opt/bix-english/scripts/cap-nhat-vps.sh /usr/local/bin/cap-nhat-bix
sudo rm -f ~casa/cap-nhat-bix.sh
```

Script nằm ở `/usr/local/bin`, thuộc root: `bix` chạy được nhưng không sửa được, nên một gói npm có mã độc cũng không cài cắm được vào lần cập nhật sau. Script cũ trong nhà `casa` không còn dùng được (giờ `casa` không ghi vào thư mục của `bix`), nên xoá cho khỏi nhầm.

Từ giờ **đừng chạy `git`, `npm` trong `/opt/bix-english` bằng `casa` hay root** (git sẽ báo "dubious ownership"; npm sẽ tạo tệp mà `bix` không sửa được). Mọi việc đi qua `sudo -u bix -H …`.

Tiếp theo: thay tệp Caddy (mục 3), rồi chạy cập nhật lần đầu (mục 4).

**Muốn quay về cách cũ** (chưa cần thì bỏ qua):

```bash
sudo rm /var/www/bix-english
sudo cp -a /var/www/bix-releases/hien-tai/. /var/www/bix-english/
sudo chown -R casa:casa /var/www/bix-english /opt/bix-english
```

Lệnh đầu chỉ xoá liên kết, không xoá bản nào. Các bản trong `/var/www/bix-releases` vẫn còn; xoá khi chắc không cần.

### Cài mới từ đầu (máy chưa từng có Bix)

Làm mục 1, rồi:

```bash
node --version
```

Phải in `v22.12` trở lên (Vite 8 cần Node 20.19+ hoặc 22.12+).

```bash
rsync --version          # máy InterData đã có sẵn (3.2.7); chỉ khi báo không có lệnh mới cài: sudo apt-get install -y rsync
sudo mkdir -p /opt/bix-english /var/www/bix-releases
sudo chown bix:bix /opt/bix-english /var/www/bix-releases
sudo -u bix -H git clone -b main https://github.com/pichu124/english-for-kids.git /opt/bix-english
sudo ln -s /var/www/bix-releases/hien-tai /var/www/bix-english
sudo install -o root -g root -m 755 /opt/bix-english/scripts/cap-nhat-vps.sh /usr/local/bin/cap-nhat-bix
getent hosts bix-english.duckdns.org
```

Dòng cuối phải in `<IP máy chủ>  bix-english.duckdns.org`. Chưa ra thì chờ vài phút sau khi bấm update ip trên duckdns. Rồi làm mục 3 và mục 4.

Kho mã đang **công khai** nên clone bằng HTTPS là đủ. Nếu sau này chuyển kho sang riêng tư, làm khoá chỉ đọc (deploy key) cho người dùng `bix`, giống mục 1 của `docs/TRIEN-KHAI.md` bên casa-lead.

## 3. HTTPS qua Caddy

Giữ bản cũ để lỡ hỏng còn trả lại, rồi chép tệp mới từ kho mã:

```bash
sudo cp /etc/caddy/sites/bix-english.caddy ~/bix-english.caddy.cu
sudo cp /opt/bix-english/deploy/bix-english.caddy /etc/caddy/sites/bix-english.caddy
sudo chown root:root /etc/caddy/sites/bix-english.caddy
cat /etc/caddy/sites/bix-english.caddy
```

(Cài mới thì bỏ dòng đầu.) Đọc lại nội dung vừa in: dòng đầu phải là tên miền đang dùng (`bix-english.duckdns.org {`, hoặc tên miền của trường sau mục 7). Khác thì sửa bằng `sudo nano /etc/caddy/sites/bix-english.caddy`, lưu bằng Ctrl+O, Enter, thoát bằng Ctrl+X.

Kiểm tra cú pháp:

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
```

Chỉ khi thấy `Valid configuration` mới nạp lại:

```bash
sudo systemctl reload caddy
```

Tệp này đã được thử với đúng bản Caddy 2.6.2 của Ubuntu 24.04. Vì sao có các dòng trong đó:
- `root * /var/www/bix-english`: liên kết tới bản đang chạy. Đổi bản là đổi liên kết, không phải sửa Caddy.
- `encode zstd gzip`: chỉ nén chữ (html, js, css, json). Caddy 2.6 mặc định **không** nén mp3, hình, kiểu chữ, vì các tệp đó đã nén sẵn; đã thử: mp3 trả về không có `content-encoding`.
- `Permissions-Policy … microphone=(self)`: cho trang dùng micro; `camera=(self)`: cho trò Magic Cards đọc mã trên thẻ giấy (app chỉ mở camera khi bố mẹ đã bật); chặn vị trí.
- `/`, `index.html`, `sw.js`, `catalog.json`, `audio/manifest.json` là **`no-cache`**: tên giữ nguyên mà nội dung đổi mỗi lần cập nhật. Thiếu dòng này, tablet có thể giữ bản cũ rất lâu. `no-cache` không có nghĩa là tải lại cả tệp: trình duyệt hỏi lại, không đổi thì máy chủ trả `304`, rất nhẹ.
- `assets/*` cache một năm: tên tệp trong `assets/` đổi theo nội dung mỗi lần build, nên cache lâu không bao giờ ra bản cũ.
- `audio/*.mp3` cache **một tuần**: tên tệp giọng đọc chưa chắc đổi theo nội dung, nên không cache vĩnh viễn. Trong app, giọng đọc còn được giữ trong bộ nhớ riêng của app (service worker) nên dùng được khi không có mạng. `Cross-Origin-Resource-Policy: same-origin`: trang khác không nhúng được tệp giọng đọc.
- `file` trong hai khối trên: chỉ gắn cache dài khi tệp có thật, để một lỗi 404 (ví dụ đúng lúc đổi bản) không bị trình duyệt nhớ cả năm.
- `manifest.webmanifest` phải có kiểu `application/manifest+json`: Caddy 2.6 không biết đuôi `.webmanifest` nên trả `text/plain`. Đi cùng `nosniff`, Chrome có thể bỏ qua manifest và **không cho cài app**.
- Không có dòng `log`: Caddy **không ghi nhật ký truy cập**, máy không lưu IP của các gia đình (xem mục 8).

Lỡ hỏng, trả bản cũ: `sudo cp ~/bix-english.caddy.cu /etc/caddy/sites/bix-english.caddy && sudo systemctl reload caddy`.

## 4. Cập nhật (lần đầu và mỗi khi `main` có bản mới)

```bash
sudo -u bix -H cap-nhat-bix
```

Script làm lần lượt, bước nào lỗi là dừng ngay và trang vẫn chạy bản cũ:

1. Khoá: hai lần cập nhật chạy chồng nhau thì lần sau báo "đang có một lần cập nhật khác chạy" và dừng.
2. In **bản đang chạy**, `git pull` nhánh `main`, in **bản mới**. Đã là bản mới nhất thì báo và thôi.
3. `npm ci --ignore-scripts`: cài đúng các gói trong `package-lock.json`, **không chạy mã cài đặt** của gói nào (dự án không cần; đã thử build được). Bớt hẳn một đường cho mã lạ chạy trên máy.
4. `npm test`, `npm run build`, rồi kiểm mọi câu trong `audio/manifest.json` đều có tệp mp3.
5. Chép bản build vào thư mục mới `/var/www/bix-releases/<mã>` (mã git, cũng là số phiên bản hiện trong Khu bố mẹ). Tệp nào giống hệt bản đang chạy (so theo nội dung) thì **dùng chung** với bản đang chạy (liên kết cứng): ~10.000 tệp mp3 không bị chép lại, ba bản giữ lại chỉ tốn chỗ như một bản. Script in số tệp mới và số tệp dùng chung.
6. Đổi liên kết `hien-tai` sang bản mới **trong một bước**: không có lúc nào trang nửa cũ nửa mới.
7. Kiểm thật trên `https://<tên miền>` (gọi thẳng Caddy trên máy này): trang chủ trả `200`, `sw.js` trên mạng giống hệt `sw.js` vừa build, `audio/manifest.json` trả `200`. **Một phép kiểm hỏng là tự quay về bản trước** và báo lỗi; bản hỏng được để lại để xem.
8. Giữ 3 bản gần nhất (luôn giữ bản đang chạy và bản ngay trước), xoá các bản cũ hơn.

Kết quả tốt trông như sau:

```
Bản đang chạy: 1c62156 01/12/2026 09:30 Nội dung commit cũ
Bản mới:       224091d 01/12/2026 09:31 Nội dung commit mới
Giọng đọc: 8606 câu, đủ tệp.
Đã chép: 4 tệp mới, 8955 tệp dùng chung với bản cũ.
Kiểm trên https://bix-english.duckdns.org :
  ✓ trang chủ: 200
  ✓ sw.js khớp bản 224091d (const CACHE = 'efk-5689abfdef')
  ✓ audio/manifest.json: 200
Xong. Đang chạy: 224091d 01/12/2026 09:31 Nội dung commit mới
```

Script in dòng `Lưu ý: script cập nhật trong kho mã đã đổi` thì cài lại bản mới của chính nó:

```bash
sudo install -o root -g root -m 755 /opt/bix-english/scripts/cap-nhat-vps.sh /usr/local/bin/cap-nhat-bix
```

Chỉ kiểm, không đổi gì: `sudo -u bix -H cap-nhat-bix --kiem`.

**Tablet đã cài app:** mở, đóng hẳn, mở lại. Lần mở thứ hai mới là bản mới (service worker tải bản mới ở lần mở đầu).

**Giọng đọc tải một lần:** lần cập nhật đầu tiên có cách giữ giọng đọc mới, mỗi máy tải toàn bộ giọng đọc **một lần** (110–150 MB) rồi giữ luôn qua các lần cập nhật sau. Báo phụ huynh mở app lần đầu sau cập nhật **khi có Wi-Fi**, đừng dùng 4G. Máy chủ: 100 máy là khoảng 15 GB truyền đi trong vài ngày đầu.

### Quay lui về bản trước (một dòng)

```bash
sudo -u bix -H cap-nhat-bix --quay-lui
```

Đổi về bản chạy ngay trước rồi kiểm như trên. Chạy lần nữa là đổi lại. Về một bản cụ thể: `sudo -u bix -H cap-nhat-bix --quay-lui <mã>`; gõ mã sai thì script in danh sách các bản đang có. Không build lại gì nên xong trong một giây.

Tiến độ của bé không bị ảnh hưởng, vì nó nằm trên tablet. Sau khi quay lui, **đừng chạy cập nhật lại** cho tới khi `main` có bản sửa: chạy là bản hỏng (vẫn là bản mới nhất của `main`) lên lại.

Script hỏng không chạy được thì đổi liên kết bằng tay (thay `<mã>` bằng tên một thư mục trong `ls -lt /var/www/bix-releases`):

```bash
sudo -u bix ln -sfn <mã> /var/www/bix-releases/.hien-tai.moi && sudo -u bix mv -T /var/www/bix-releases/.hien-tai.moi /var/www/bix-releases/hien-tai
```

## 5. Kiểm

Lần đầu chờ khoảng 1 phút để Caddy xin chứng chỉ.

```bash
curl -sI https://bix-english.duckdns.org/ | head -1
curl -sI https://bix-english.duckdns.org/sw.js | grep -i cache-control
curl -sI https://bix-english.duckdns.org/ | grep -i permissions-policy
curl -sI https://bix-english.duckdns.org/manifest.webmanifest | grep -i content-type
curl -s https://bix-english.duckdns.org/audio/manifest.json | head -c 80; echo
curl -sI -H 'Accept-Encoding: gzip' https://bix-english.duckdns.org/audio/$(curl -s https://bix-english.duckdns.org/audio/manifest.json | grep -o '[a-z0-9-]*\.mp3' | head -1) | grep -iE 'cache-control|content-encoding|cross-origin'
curl -sI https://casa-school.duckdns.org/healthz | head -1
curl -s https://casa-lead.duckdns.org/healthz; echo
```

Phải ra lần lượt:
1. `HTTP/2 200`
2. `cache-control: no-cache`
3. dòng có `microphone=(self)`
4. `content-type: application/manifest+json`
5. đầu tệp manifest giọng đọc, dạng `{ "lines": { …`
6. hai dòng `cache-control: public, max-age=604800` và `cross-origin-resource-policy: same-origin`, **không** có dòng `content-encoding` (mp3 không bị nén lại)
7. `HTTP/2 200`: CASA Mầm non vẫn chạy.
8. `ok`: Chăm sóc lead vẫn chạy.

Lỗi chứng chỉ thì xem `sudo journalctl -u caddy -n 30 --no-pager`.

## 6. Mở trên tablet

1. Chrome trên tablet (có Wi-Fi) → https://bix-english.duckdns.org → bấm ▶, nghe Bix chào.
2. Vào **🔒 Bố mẹ** → **Thử micro**: Chrome hỏi quyền micro → **Cho phép** → nói "dog".
3. ⋮ → **Thêm vào màn hình chính** (hoặc **Cài đặt ứng dụng**).
4. Làm tiếp checklist "Thử thật trên tablet" trong `README.md`.

## 7. Đổi sang tên miền của trường (làm TRƯỚC khi phát rộng)

App chạy ở tên miền con của trường: **`english.casadeibambini.edu.vn`** (chốt 01/12/2026). DNS của `casadeibambini.edu.vn` quản lý tại ZoneDNS.vn; tên miền gốc hiện vẫn trỏ về site WordPress cũ, không liên quan tới bản ghi `english` này.

> **Quan trọng:** trình duyệt cất tiến độ của bé **theo tên miền**. Cùng một tablet, `bix-english.duckdns.org` và `english.casadeibambini.edu.vn` là hai nơi riêng: mở tên mới thì bé bắt đầu lại từ đầu. Vì vậy đổi tên miền **trước khi** phát cho các gia đình. Đổi sau thì từng nhà phải tự sao lưu ở tên cũ rồi khôi phục ở tên mới (bước 6 dưới đây), không có cách nào chuyển hộ từ máy chủ, vì máy chủ không giữ tiến độ.

1. Người quản lý tên miền của trường (tài khoản ZoneDNS.vn) thêm một bản ghi DNS loại **A**: host `english`, giá trị `<IP máy chủ>` (IP của VPS InterData), TTL 300. Không đụng bản ghi nào khác của trường (đặc biệt bản ghi `@`, `www`, `mail` và MX của email).
2. Kiểm (chờ vài phút tới vài giờ tuỳ nhà cung cấp tên miền):

   ```bash
   getent hosts english.casadeibambini.edu.vn
   ```

   Phải in `<IP máy chủ>  english.casadeibambini.edu.vn`.
3. Sửa dòng đầu của tệp Caddy cho **cả hai tên** cùng chạy trong thời gian chuyển:

   ```bash
   sudo nano /etc/caddy/sites/bix-english.caddy
   ```

   Dòng đầu thành: `bix-english.duckdns.org, english.casadeibambini.edu.vn {` (tệp `deploy/bix-english.caddy` trong kho mã đã có sẵn dòng này: có thể chép đè như mục 3 thay vì sửa tay). Lưu, thoát, rồi:

   ```bash
   sudo caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload caddy
   ```

   Chờ 1 phút để Caddy xin chứng chỉ cho tên mới. Báo lỗi chứng chỉ thì xem `sudo journalctl -u caddy -n 30 --no-pager`; nếu nhắc tới `CAA`, nhờ người quản lý tên miền cho phép Let's Encrypt.
4. Cho script cập nhật biết tên mới (tệp thuộc root, script đọc mỗi lần chạy):

   ```bash
   echo 'TEN_MIEN=english.casadeibambini.edu.vn' | sudo tee /etc/bix-english.conf
   sudo -u bix -H cap-nhat-bix --kiem
   ```

   Phải ra ba dấu ✓ với tên mới. Trong kho mã, sửa dòng đầu `deploy/bix-english.caddy` cho khớp, để lần sau chép không bị lùi về tên cũ.
5. Đổi mọi chỗ trỏ tới Bix sang tên mới: link gửi phụ huynh, mã QR, liên kết từ casa-mamnon (đường dẫn `/?unit=…`, nhờ người lo casa-mamnon), mục 5 và 6 của tài liệu này.
6. Gia đình **đã** dùng tên cũ: trên tablet, mở app cũ → **Khu bố mẹ → Sao lưu** → tải tệp sao lưu. Mở `https://english.casadeibambini.edu.vn` → cài app → **Khu bố mẹ → Sao lưu** → khôi phục từ tệp vừa tải. Rồi gỡ app cũ khỏi màn hình chính.
7. Khi chắc mọi nhà đã chuyển (nên đợi hết một học kỳ), bỏ tên cũ khỏi dòng đầu tệp Caddy. Muốn ai gõ tên cũ được đưa sang tên mới thì thêm một khối riêng ở cuối tệp:

   ```
   bix-english.duckdns.org {
       redir https://english.casadeibambini.edu.vn{uri}
   }
   ```

   Chỉ làm khi chắc không còn ai cần sao lưu ở tên cũ: đã chuyển hướng thì không mở trang cũ để sao lưu được nữa.

**Đừng xoá tên `bix-english` trên duckdns.org** trong ít nhất một năm, kể cả khi đã thôi dùng (để nó trỏ về `<IP máy chủ>` là được, không tốn gì). Người khác lấy được tên đó thì trang của họ đọc được tiến độ và tên gọi của bé còn sót trên các tablet từng mở tên cũ.

## 8. Theo dõi

Không cần cài gì lên VPS cho phần này, trừ một dòng cron.

**Trang còn sống không** (miễn phí, ví dụ UptimeRobot): tạo một monitor loại **Keyword**, địa chỉ `https://<tên miền>/sw.js`, từ khoá `const CACHE`, 5 phút một lần, báo qua thư. Vì sao `sw.js` mà không phải trang chủ: Caddy trả trang chủ được cả khi thư mục bản phát hành hỏng một nửa; `sw.js` có `const CACHE` thì chắc chắn bản build đang được phục vụ đúng. Dịch vụ này chỉ thấy tệp công khai, không thấy gì của bé. Đổi tên miền (mục 7) thì sửa địa chỉ monitor.

**Ổ đĩa sắp đầy** (miễn phí, healthchecks.io): tạo một check, chu kỳ 30 phút, thời gian chờ 1 giờ, lấy **địa chỉ ping** của nó. Rồi:

```bash
sudo cp /opt/bix-english/deploy/kiem-o-dia.cron /etc/cron.d/kiem-o-dia
sudo chown root:root /etc/cron.d/kiem-o-dia
sudo chmod 644 /etc/cron.d/kiem-o-dia
sudo nano /etc/cron.d/kiem-o-dia
```

Trong `nano`, thay `<địa chỉ ping>` ở dòng cuối bằng địa chỉ vừa lấy, lưu, thoát. Cứ 30 phút, ổ đĩa còn dưới 85% thì máy "điểm danh" với healthchecks.io; quá 85%, hoặc máy chủ tắt, thì không điểm danh và healthchecks.io gửi thư báo. Không cần cài máy gửi thư trên VPS. Tên tệp trong `/etc/cron.d` **không được có dấu chấm**, cron bỏ qua những tệp đó. Địa chỉ ping chỉ nằm trên VPS, không đưa vào kho mã.

Bix chiếm ổ đĩa khoảng: kho mã và lịch sử git (lớn dần mỗi lần thu âm lại giọng đọc) cộng `dist/` cộng một bộ giọng đọc dùng chung cho 3 bản giữ lại, tổng cỡ 0,5–1 GB. Xem nhanh: `sudo du -sh /opt/bix-english /var/www/bix-releases`.

**Riêng tư:** tệp Caddy của Bix **không** ghi nhật ký truy cập (không có dòng `log`), nên máy không lưu IP hay giờ mở app của gia đình nào. Chỉ khi cần dò lỗi mới bật tạm, thêm vào trong khối của tệp Caddy:

```
    log {
        output file /var/log/caddy/bix-english.log {
            roll_size 10MiB
            roll_keep 2
            roll_keep_for 72h
        }
    }
```

Nhật ký tự xoá sau 3 ngày. Dò xong thì bỏ khối đó, `validate`, `reload`, rồi `sudo rm -f /var/log/caddy/bix-english*.log`.

## Gỡ app khỏi máy (khi chuyển đi nơi khác)

```bash
sudo rm /etc/caddy/sites/bix-english.caddy
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo rm /var/www/bix-english
sudo rm -rf /opt/bix-english /var/www/bix-releases
sudo rm -f /usr/local/bin/cap-nhat-bix /etc/bix-english.conf /etc/cron.d/kiem-o-dia
sudo deluser --remove-home bix
```

Trên tablet, tiến độ của bé gắn với tên miền: chuyển sang tên miền mới thì bé bắt đầu lại từ đầu, trừ khi bố mẹ sao lưu rồi khôi phục (mục 7, bước 6). Giữ tên miền cũ thêm một thời gian như ở cuối mục 7.
