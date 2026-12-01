#!/bin/bash
# Cập nhật Bix English trên VPS. Chạy bằng người dùng riêng `bix` (không phải `casa`, không phải root).
# Cài một lần (chép ra ngoài kho mã, để git pull không sửa đúng tệp đang chạy):
#   sudo install -o root -g root -m 755 /opt/bix-english/scripts/cap-nhat-vps.sh /usr/local/bin/cap-nhat-bix
# Cập nhật:        sudo -u bix -H cap-nhat-bix
# Quay lui:        sudo -u bix -H cap-nhat-bix --quay-lui          (về bản chạy ngay trước)
#                  sudo -u bix -H cap-nhat-bix --quay-lui <mã>     (về một bản cụ thể trong /var/www/bix-releases)
# Chỉ kiểm:        sudo -u bix -H cap-nhat-bix --kiem              (không đổi gì)
# Xem chi tiết: docs/TRIEN-KHAI-VPS.md.
#
# Cách làm: build trong /opt/bix-english, chép vào một thư mục mới /var/www/bix-releases/<mã git>,
# rồi đổi liên kết /var/www/bix-releases/hien-tai sang thư mục đó trong một bước (trang không bao giờ
# nửa cũ nửa mới). Kiểm trên mạng; hỏng thì tự quay về bản trước. Giữ 3 bản gần nhất.
set -euo pipefail
umask 022
TU_THAN="$(readlink -f "${BASH_SOURCE[0]}")"
cd /    # thư mục đang đứng có thể là nhà của người dùng khác, bix không vào được

# Tên miền: biến môi trường TEN_MIEN, hoặc dòng TEN_MIEN=... trong /etc/bix-english.conf, hoặc mặc định.
CAU_HINH="${CAU_HINH:-/etc/bix-english.conf}"
if [ -z "${TEN_MIEN:-}" ] && [ -r "$CAU_HINH" ]; then
  TEN_MIEN="$(sed -n 's/^[[:space:]]*TEN_MIEN=[[:space:]]*//p' "$CAU_HINH" | tail -n 1 | tr -d "\"' \r")"
fi
TEN_MIEN="${TEN_MIEN:-english.casadeibambini.edu.vn}"
MA="${MA:-/opt/bix-english}"              # kho mã (git clone), thuộc bix
KHO="${KHO:-/var/www/bix-releases}"       # các bản phát hành, thuộc bix
WEB="${WEB:-/var/www/bix-english}"        # liên kết Caddy phục vụ → $KHO/hien-tai
GIU="${GIU:-3}"                           # số bản giữ lại
NHANH=main
GOC="${GOC:-https://$TEN_MIEN}"           # địa chỉ để kiểm sau khi đổi bản
# Kiểm thẳng vào Caddy trên chính máy này (127.0.0.1), không phụ thuộc DNS bên ngoài.
# Để trống (KIEM_QUA=) thì kiểm qua DNS như khách.
KIEM_QUA="${KIEM_QUA-127.0.0.1}"

loi() { echo "LỖI: $*" >&2; exit 1; }

ten_cua() { # tên bản mà liên kết $KHO/$1 trỏ tới (trống nếu chưa có)
  local t
  t="$(readlink "$KHO/$1" 2>/dev/null)" || return 0
  basename "$t"
}

lien_ket() { # đổi $KHO/$1 → $2 trong một bước (rename là nguyên tử)
  ln -sfn "$2" "$KHO/.$1.moi"
  mv -T "$KHO/.$1.moi" "$KHO/$1"
}

mo_ta() { # "abc1234 01/12/2026 09:30 Nội dung commit"; tên không phải commit thì in nguyên tên
  [ -n "$1" ] || { echo "(chưa có)"; return 0; }
  git -C "$MA" log -1 --format='%h %ad %s' --date=format:'%d/%m/%Y %H:%M' --end-of-options "$1" 2>/dev/null || echo "$1"
}

TAMKIEM=""
kiem() { # $1 = thư mục bản vừa bật. Trả 0 khi cả ba phép kiểm đều qua.
  local thu="$1" ok=0 ma
  local them=(-fsS --max-time 20 --retry 2 --retry-delay 2 -H 'Cache-Control: no-cache')
  [ -n "$KIEM_QUA" ] && them+=(--resolve "$TEN_MIEN:443:$KIEM_QUA")
  [ -n "$TAMKIEM" ] || TAMKIEM="$(mktemp)"

  ma="$(curl "${them[@]}" -o /dev/null -w '%{http_code}' "$GOC/" 2>/dev/null)" || true
  if [ "$ma" = 200 ]; then echo "  ✓ trang chủ: 200"; else echo "  ✗ trang chủ: ${ma:-không kết nối được}"; ok=1; fi

  if curl "${them[@]}" -o "$TAMKIEM" "$GOC/sw.js" && cmp -s "$TAMKIEM" "$thu/sw.js"; then
    echo "  ✓ sw.js khớp bản ${thu##*/} ($(grep -o "const CACHE = '[^']*'" "$thu/sw.js" || true))"
  else
    echo "  ✗ sw.js trên mạng không khớp bản ${thu##*/}"; ok=1
  fi

  if curl "${them[@]}" -o /dev/null "$GOC/audio/manifest.json"; then
    echo "  ✓ audio/manifest.json: 200"
  else
    echo "  ✗ audio/manifest.json không tải được"; ok=1
  fi
  return "$ok"
}

TAM=""      # thư mục đang chép dở
DA_BAT=""   # bản vừa bật nhưng chưa kiểm xong
CU_TEN=""   # bản đang chạy lúc bắt đầu
don_dep() {
  local rc=$?
  [ -n "$TAM" ] && rm -rf "$TAM"
  if [ -n "$DA_BAT" ]; then
    [ "$rc" -ne 0 ] || rc=1
    if [ -n "$CU_TEN" ] && [ -d "$KHO/$CU_TEN" ]; then
      lien_ket hien-tai "$CU_TEN"
      echo ""
      echo "ĐÃ TỰ QUAY VỀ bản cũ: $(mo_ta "$CU_TEN")"
      echo "Kiểm lại bản cũ:"
      kiem "$KHO/$CU_TEN" || echo "Bản cũ cũng không qua phép kiểm: có thể lỗi ở Caddy hoặc tên miền, không phải ở mã. Xem: sudo journalctl -u caddy -n 30 --no-pager"
      echo "Bản lỗi vẫn để trong $KHO/$DA_BAT để xem."
    else
      echo "Không có bản cũ để quay về. Trang đang chạy bản $DA_BAT (chưa qua phép kiểm)."
    fi
  fi
  [ -n "$TAMKIEM" ] && rm -f "$TAMKIEM"
  exit "$rc"
}
trap don_dep EXIT
trap 'echo "Bị ngắt giữa chừng."; exit 130' INT TERM HUP

don_ban_cu() { # giữ $GIU bản: bản đang chạy, bản trước đó, rồi các bản mới nhất còn lại
  local hien truoc cho d
  hien="$(ten_cua hien-tai)"; truoc="$(ten_cua truoc-do)"
  cho="$GIU"
  [ -n "$hien" ] && [ -d "$KHO/$hien" ] && cho=$((cho - 1))
  [ -n "$truoc" ] && [ "$truoc" != "$hien" ] && [ -d "$KHO/$truoc" ] && cho=$((cho - 1))
  while IFS= read -r d; do
    [ "$d" = "$hien" ] || [ "$d" = "$truoc" ] && continue
    if [ "$cho" -gt 0 ]; then cho=$((cho - 1)); continue; fi
    echo "Xoá bản cũ: $d"
    rm -rf "${KHO:?}/$d"
  done < <(find "$KHO" -mindepth 1 -maxdepth 1 -type d ! -name '.*' -printf '%T@ %f\n' | sort -rn | cut -d' ' -f2-)
}

# ---- Kiểm trước khi làm gì ----
CHE_DO=cap-nhat
case "${1:-}" in
  "") ;;
  --quay-lui) CHE_DO=quay-lui ;;
  --kiem) CHE_DO=kiem ;;
  -h|--help) sed -n '2,10p' "$TU_THAN"; exit 0 ;;
  *) loi "không hiểu '$1'. Dùng: cap-nhat-bix   hoặc   cap-nhat-bix --quay-lui [mã]   hoặc   cap-nhat-bix --kiem" ;;
esac

[ "$(id -u)" -ne 0 ] || loi "không chạy bằng root. Dùng: sudo -u bix -H cap-nhat-bix"
[ -d "$MA/.git" ] || loi "không thấy kho mã $MA"
[ -O "$MA" ] || loi "$MA không thuộc người dùng $(id -un). Dùng: sudo -u bix -H cap-nhat-bix"
{ [ -d "$KHO" ] && [ -O "$KHO" ]; } || loi "$KHO chưa có hoặc không thuộc $(id -un). Xem docs/TRIEN-KHAI-VPS.md, mục người dùng bix."
if [ ! -L "$WEB" ]; then
  [ -d "$WEB" ] && loi "$WEB vẫn là thư mục thường (cách cài cũ). Làm mục 'Chuyển từ cách cài cũ' trong docs/TRIEN-KHAI-VPS.md trước."
  loi "chưa có liên kết $WEB → $KHO/hien-tai. Xem docs/TRIEN-KHAI-VPS.md."
fi
[ "$(readlink "$WEB")" = "$KHO/hien-tai" ] || loi "$WEB đang trỏ tới '$(readlink "$WEB")', phải là $KHO/hien-tai."

# Chỉ một lần cập nhật chạy một lúc (hai lần chạy chồng nhau sẽ chép đè lên nhau).
exec 9>"$KHO/.khoa"
flock -n 9 || loi "đang có một lần cập nhật khác chạy. Chờ nó xong rồi chạy lại."
rm -rf "$KHO"/.dang-chep-* "$KHO"/.hien-tai.moi "$KHO"/.truoc-do.moi   # sót lại từ lần bị ngắt

CU_TEN="$(ten_cua hien-tai)"
echo "Tên miền:      $TEN_MIEN"
echo "Bản đang chạy: $(mo_ta "$CU_TEN")"

# ---- Chỉ kiểm ----
if [ "$CHE_DO" = kiem ]; then
  { [ -n "$CU_TEN" ] && [ -d "$KHO/$CU_TEN" ]; } || loi "chưa có bản nào đang chạy."
  echo "Kiểm trên $GOC :"
  kiem "$KHO/$CU_TEN" || exit 1
  exit 0
fi

# ---- Quay lui ----
if [ "$CHE_DO" = quay-lui ]; then
  DICH="$(basename "${2:-$(ten_cua truoc-do)}")"
  if [ -z "$DICH" ] || [ ! -d "$KHO/$DICH" ] || [ "$DICH" = "$CU_TEN" ]; then
    echo "Các bản đang có (mới nhất trước):"
    find "$KHO" -mindepth 1 -maxdepth 1 -type d ! -name '.*' -printf '%T@ %f\n' | sort -rn | cut -d' ' -f2- |
      while IFS= read -r d; do echo "  $(mo_ta "$d")"; done
    loi "không có bản '$DICH' để quay về (hoặc đó chính là bản đang chạy). Gõ: cap-nhat-bix --quay-lui <mã>"
  fi
  DA_BAT="$DICH"
  lien_ket hien-tai "$DICH"
  echo "Đã chuyển sang: $(mo_ta "$DICH"). Kiểm:"
  kiem "$KHO/$DICH" || exit 1
  [ -n "$CU_TEN" ] && lien_ket truoc-do "$CU_TEN"
  DA_BAT=""
  echo "Xong. Muốn quay lại bản vừa rời: sudo -u bix -H cap-nhat-bix --quay-lui"
  exit 0
fi

# ---- Cập nhật ----
cd "$MA"
[ -z "$(git status --porcelain --untracked-files=no)" ] || loi "trong $MA có tệp bị sửa tay (git status). Bỏ các sửa đó rồi chạy lại."
git pull --ff-only origin "$NHANH"
if ! cmp -s "$TU_THAN" scripts/cap-nhat-vps.sh; then
  echo "Lưu ý: script cập nhật trong kho mã đã đổi. Sau lần này, cài lại:"
  echo "  sudo install -o root -g root -m 755 $MA/scripts/cap-nhat-vps.sh /usr/local/bin/cap-nhat-bix"
fi
SHA="$(git rev-parse --short HEAD)"
if [ "$SHA" = "$CU_TEN" ]; then
  echo "Trang đã chạy bản mới nhất của $NHANH ($SHA). Không có gì để cập nhật."
  exit 0
fi
echo "Bản mới:       $(mo_ta "$SHA")"

trong="$(df -Pk "$KHO" | awk 'NR==2 {print $4}')"
[ "$trong" -gt 500000 ] || loi "ổ đĩa còn dưới 500 MB ($((trong / 1024)) MB). Dọn chỗ trước khi cập nhật."

# --ignore-scripts: không chạy mã cài đặt của các gói npm (dự án không cần; rollup/esbuild/lightningcss
# tải bản dựng sẵn qua gói phụ, không qua script cài đặt).
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build

for f in index.html sw.js audio/manifest.json; do
  [ -s "dist/$f" ] || loi "bản build thiếu dist/$f"
done
# Mọi câu trong audio/manifest.json phải có tệp mp3 đi kèm (giọng đọc chưa commit đủ thì dừng ở đây).
node -e '
  const fs = require("fs");
  const m = JSON.parse(fs.readFileSync("dist/audio/manifest.json", "utf8"));
  const files = Object.values(m.lines || {}).map((f) => String(f).split("?")[0]);
  const thieu = files.filter((f) => !fs.existsSync("dist/audio/" + f));
  if (thieu.length) {
    console.error("LỖI: thiếu " + thieu.length + " tệp giọng đọc, ví dụ: " + thieu.slice(0, 3).join(", "));
    console.error("Commit đủ public/audio rồi mới cập nhật.");
    process.exit(1);
  }
  console.log("Giọng đọc: " + files.length + " câu, đủ tệp.");
'

# Chép sang thư mục bản mới. Tệp giống hệt bản đang chạy (so theo nội dung, --checksum) thành liên kết
# cứng (--link-dest): không tốn chỗ, không chép lại ~10.000 tệp mp3. Không dùng -a: Vite đặt lại giờ
# sửa tệp mỗi lần build, giữ giờ đó thì rsync coi là khác và chép lại hết.
TAM="$KHO/.dang-chep-$SHA"
lien_cu=()
[ -n "$CU_TEN" ] && [ -d "$KHO/$CU_TEN" ] && lien_cu=(--link-dest="$KHO/$CU_TEN")
rsync -rl --checksum --delete --chmod=D755,F644 "${lien_cu[@]}" dist/ "$TAM/"
rm -rf "${KHO:?}/$SHA"    # sót lại từ một lần trước của cùng mã (không phải bản đang chạy)
mv -T "$TAM" "$KHO/$SHA"
TAM=""
touch "$KHO/$SHA"
echo "Đã chép: $(find "$KHO/$SHA" -type f -links 1 | wc -l) tệp mới, $(find "$KHO/$SHA" -type f -links +1 | wc -l) tệp dùng chung với bản cũ."

# Đổi bản trong một bước, rồi kiểm. Lỗi từ đây trở đi → don_dep tự quay về $CU_TEN.
DA_BAT="$SHA"
lien_ket hien-tai "$SHA"
sleep 1
echo "Kiểm trên $GOC :"
kiem "$KHO/$SHA" || exit 1
[ -n "$CU_TEN" ] && lien_ket truoc-do "$CU_TEN"
DA_BAT=""

don_ban_cu
echo ""
echo "Xong. Đang chạy: $(mo_ta "$SHA")"
[ -n "$CU_TEN" ] && echo "Quay lui nếu cần: sudo -u bix -H cap-nhat-bix --quay-lui   (về $CU_TEN)"
exit 0
