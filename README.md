# Bix English: app học nói tiếng Anh cho bé (bản 0, dùng trong gia đình)

Web app (PWA) cho bé 6 tuổi dùng trên tablet Android (Chrome). Mỗi bài học 5–8 phút theo vòng **nghe → nói → chơi → nhận thưởng**, cùng nhân vật khối vuông **Bix** (tự thiết kế: đầu hộp, ăng-ten đỏ, kính vuông màu cam, trái tim pixel trên ngực).

Mục tiêu bản 0 là kiểm chứng hai điều:
1. Bé có chịu **nói** tiếng Anh với nhân vật mỗi ngày không?
2. Nhận dạng giọng nói của trình duyệt có **nghe đúng giọng bé** không?

Cả hai được đo trong **Khu vực bố mẹ → Nhật ký 14 ngày** (số ngày có nói; tỉ lệ máy tự nhận đúng so với bố mẹ chấm).

## Chạy thử

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # kiểm tra kiểu + build ra dist/
npm run preview    # chạy bản build ở http://localhost:4173
```

Micro chỉ chạy trên **HTTPS** hoặc `localhost`. Muốn thử trên tablet thì deploy lên Vercel (xem dưới). Mở `http://192.168.x.x` qua mạng LAN sẽ không dùng được micro.

### Kiểm thử

```bash
npm test                       # unit test bộ chấm phát âm dễ (vitest)
npm run build && npm run preview &
npm run e2e                    # chơi tự động trọn bài, kéo thả, khu bố mẹ, offline
```

Test e2e dùng giọng đọc và nhận giọng **giả lập** (`tests/e2e/fakes.js`), nên không thay được việc thử thật trên tablet.

## Cấu trúc thư mục

```
content/            words/ (ngân hàng từ), units/ (bài), stories/ (truyện), alphabet.json (bảng chữ cái)
public/             manifest, icon (icon.svg → PNG bằng `npm run icons`)
scripts/            make-icons.mjs, cap-nhat-vps.sh (cập nhật trên VPS)
src/
  main.ts           khởi động, đăng ký màn hình
  router.ts         chuyển màn hình + dọn dẹp khi rời màn
  content.ts        nạp content/*.json (import.meta.glob) + kiểm tra dữ liệu
  art/              Bix (SVG, 6 trạng thái), khối voxel, khối xây dựng
  lib/
    tts.ts          đọc bằng speechSynthesis (en-US, tốc độ 0.8)
    listen.ts       nghe bằng SpeechRecognition (maxAlternatives 5)
    match.ts        chấm dễ: chứa từ / gần giống (Levenshtein) / giống âm
    storage.ts      localStorage (bọc try/catch), tối đa 4 hồ sơ bé
    progress.ts     sticker, số bài đã học, ngày học, từ cho trò chơi
    adapt.ts        độ khó tự điều chỉnh của trò chọn hình
    memory.ts       Bix nhớ bài trước, câu hỏi trò chuyện mỗi ngày
    review.ts       ôn tập ngắt quãng (Leitner: 1, 2, 4, 7, 14, 30, 60 ngày; ôn cả từ của bậc dưới)
    usage.ts        đếm phút học, giới hạn mỗi ngày
    sfx.ts          hiệu ứng âm thanh tổng hợp (không cần file)
    pwa.ts          đăng ký service worker, nút cài app
  screens/          start (chọn bé), home, lesson/ (listen, speak, play, do-it, chant, reward), world,
                    book (My Words), wardrobe (tủ đồ Bix), garden, games (lật thẻ, bóng bay, tô màu, Who Is Who?, Riddles cho Flyers),
                    stories (truyện), parent, rest, report (báo cáo tuần), worksheet (phiếu bài tập in), certificate
  styles/
tests/              match.test.ts + e2e/
vite.config.ts      có plugin sinh dist/sw.js (precache toàn bộ app)
deploy/             tệp Caddy cho VPS
vercel.json         (cách khác) cấu hình Vercel
```

## Thêm bài học mới (không cần sửa code)

Nội dung dùng **định dạng v2**. Kế hoạch đầy đủ và tiến độ nằm ở `docs/KE-HOACH-NOI-DUNG-CAMBRIDGE.md`.

- `content/words/<chủ-đề>.json`: **ngân hàng từ**. Mỗi từ khai một lần, dùng lại được ở nhiều bậc và nhiều bài.
- `content/units/<Bậc>-<chủ-đề>.json`: **một bài (Unit)** ở một bậc, liệt kê id các từ.

```json
{
  "id": "l1-farm",
  "level": "L1",
  "topic": "farm",
  "order": 7,
  "title": "On the Farm",
  "titleVi": "Ở nông trại",
  "icon": "🐷",
  "color": "#8fd46b",
  "intro": "Let's visit the farm!",
  "playPrompt": "Where's the {word}?",
  "block": { "name": "Hay block", "style": "wood", "color": "#e9c46a" },
  "casa": { "luaTuoi": "4-5", "chuDe": "Animals", "monHoc": "Communication and Language" },
  "steps": ["listen", "do-it", "say", "tap-picture", "chant"],
  "words": ["pig", "sheep", { "id": "cow", "sentence": "This is a cow. Moo, moo!" }],
  "actions": [{ "say": "Oink like a pig!", "emoji": "🐷" }],
  "chant": { "title": "Farm Chant", "lines": ["On the farm, what do you see?", "A pig, a sheep, a cow and me!"] }
}
```

**Các trường:**
- **`level`**: `L0` (3–4 tuổi, không hiện chữ), `L1` (4–5), `L2` (Starters 5–7), `L3` (Movers), `L4` (Flyers). `casa.luaTuoi` phải khớp bậc: `3-4`, `4-5`, `5-6`.
- **`steps`**: thứ tự hoạt động. `listen` (nghe), `say` (nói), `tap-picture` (chọn hình), `do-it` (làm theo lệnh, cần `actions`), `chant` (vè, cần `chant`).
- **Phần 2 "Đọc & Viết"** (bậc Starters, tự thêm, không cần ghi vào `steps`):
  - `read`: nhìn hình, chọn đúng chữ viết, 4 lượt;
  - `spell`: chạm chữ cái để ghép từ, 3 từ ngắn nhất (từ đơn 2–6 chữ cái). Bài có dưới 2 từ như vậy thì bỏ bước này;
  - `sentence`: ghép câu từ câu mẫu đầu tiên của từ (3–6 từ), và một câu đúng/sai dạng "This is a/an …";
  - các bước khác là phần 1 "Nghe & Nói". Tắt phần 2 cho một bài bằng `"reading": false`. Link `?unit=<id>&part=2` mở thẳng phần 2.
- **Movers (bậc 3)**: phần 2 gồm `read`, `write` (gõ từ trên bàn phím a–z, từ đơn 3–8 chữ cái), `sentence`, `text`. Bài có đoạn văn thì thêm:
  ```json
  "text": { "title": "Tom Is Ill", "lines": ["Yesterday Tom was ill.", "..."],
            "questions": [{ "q": "Who was ill?", "options": ["Tom", "the doctor"], "answer": 0 }] }
  ```
  `answer` là số thứ tự đáp án đúng (bắt đầu từ 0). Hình đồng hồ: `"image": { "clock": "7:00" }`.
  Hình vẽ khi không có emoji: `"image": { "body": "knee" }` (bạn nhỏ có khoanh bộ phận) hoặc `"image": { "icon": "towel" }` (cả vị trí: above, below, near, opposite, inside, outside; và động tác: climb, hop, skip, kick, catch, throw), danh sách trong `src/art/drawings.ts`.
  Hình cây gia đình: `"image": { "family": "aunt" }` (aunt, uncle, cousin, parents, grandparents).
  Điền từ (🧩): thêm `"gap": true` vào bài, chỉ khi mỗi câu mẫu chỉ hợp với đúng một từ của bài. Hoặc soạn tay
  `"gaps": [{ "s": "Mice love ___!", "answer": "cheese", "options": ["soup", "pasta"] }]` (đáp án là chữ của một từ trong bài).
- **Flyers (bậc 4)**: phần 2 gồm `gap`, `define` (đọc định nghĩa, gõ từ; từ đơn 3–12 chữ cái), `sentence`, `text`. Mỗi từ có thể có định nghĩa:
  `"def": "You can see old and interesting things here."` (không được chứa chính từ đó). Bài cần ít nhất 2 từ có định nghĩa thì mới có bước 📝. Bài thi thử Flyers lấy câu phần Viết từ các định nghĩa này.
- **Bảng chữ cái**: `content/alphabet.json`, 26 chữ, mỗi chữ có một từ và một hình ("B is for ball").
- **`vi`** (trong ngân hàng từ): nghĩa tiếng Việt ngắn cho bố mẹ. Không bao giờ hiện cho bé.
- **Mỗi từ trong bài** có thể ghi đè `sentence`, `play`, `ask`, `image` của ngân hàng. Ví dụ bậc 0 dùng câu ngắn hơn bậc 2.
- **Hình** (`image`): `{ "emoji": "🐷" }`, `{ "color": "#e63946" }` (khối màu), hoặc `{ "text": "11" }` (chữ số lớn).
- **`accept`**: những cách máy hay nghe nhầm mà vẫn tính là đúng. **Không** đưa từ thông dụng (no, and, here, son…) hay một từ khác trong cùng bài vào đây. Bộ test sẽ chặn.
- **`block.style`**: `grass, brick, rainbow, cake, window, wood, stone, gold, plain`.
- **`parentTip`** (`{ "vi": "...", "say": "..." }`): thẻ **Chơi cùng con**. `vi` là việc bố mẹ làm ở nhà, `say` là câu tiếng Anh bố mẹ nói.
- **`chat`** (`{ "ask": "Do you like pigs?", "yes": "...", "no": "..." }`): câu hỏi có/không Bix hỏi bé, mỗi ngày một câu, kèm hai câu đáp.
- **`chant.tune`**: giai điệu nền của bài vè: `twinkle, oldmac, row, mary, london, frere`. Bỏ trống thì máy tự chọn cố định theo bài.
- **`anim`** (trong ngân hàng từ): cách hình chuyển động khi đọc, gồm `bounce, wiggle, hop, fly, drive, swim, fall, spin, pulse, sway, shine, wave`. Bỏ trống thì lấy theo chủ đề.
- **Id của bài và của từ không bao giờ đổi**, vì tiến độ của bé gắn với chúng.

### Thêm truyện

`content/stories/<id-bài>.json`. Truyện mở khi bé học xong bài đó. Đáp án câu hỏi là id một từ của bài.

```json
{
  "id": "story-l2-zoo",
  "unit": "l2-zoo",
  "title": "A Day at the Zoo",
  "icon": "🦁",
  "pages": [
    { "text": "Bix goes to the zoo.", "scene": "🎟️", "bix": true },
    { "text": "The giraffe has a long neck.", "scene": "🦒" }
  ],
  "questions": [{ "ask": "Who has a long neck?", "answer": "giraffe" }]
}
```

Câu ngắn, thì hiện tại, gọi nhân vật là "Bix" (không dùng he/she). `"bix": true` vẽ Bix nhỏ cạnh cảnh.

**Kiểm tra:** `npm test` báo lỗi nếu thiếu từ, câu mẫu không chứa từ cần học, lứa không khớp casa, hoặc từ chấp nhận dễ nhầm.

**Link mở thẳng một bài** (dùng trong casa-mamnon): `https://<tên-miền>/?unit=<id>`. Danh mục mọi bài: `https://<tên-miền>/catalog.json`.

## Phiếu bài tập in & giấy chứng nhận

- **Khu bố mẹ → Phiếu bài tập in**: chọn bậc và bài (mặc định bài bé học gần nhất), bấm **📄 Mở phiếu**, rồi **🖨️ In phiếu** (A4 dọc, 1–2 trang bài tập + 1 trang "Đáp án cho bố mẹ"). Phiếu tự tạo từ các từ của bài (`src/lib/worksheet.ts`, màn `src/screens/worksheet.ts`), không cần soạn thêm dữ liệu:
  bậc 0–1 tô màu, nối hình giống nhau, nghe và khoanh; Starters nối hình–chữ, tô chữ, nhìn hình viết từ (có chữ đầu), tìm chữ 8×8; Movers/Flyers viết từ, điền từ (`gaps`), đọc định nghĩa (`def`, Flyers), đoạn văn (`text`). In lại trong cùng ngày ra đúng phiếu đó.
- **🃏 Thẻ từ và 🎱 Bingo cả nhà** (Khu bố mẹ → Phiếu bài tập in, `src/screens/printcards.ts`): thẻ hình to của bài (6 thẻ/trang, có đường cắt, kèm trang gợi ý trò chơi), và 4 bảng Bingo 3×3 khác nhau (2 bảng/trang) với danh sách từ để bố mẹ đọc.
- **Giấy chứng nhận**: mỗi bậc học xong mọi bài có một giấy (khổ A4 ngang), màu và câu khen riêng theo bậc (`src/styles/printables.css`), mở ở **Khu bố mẹ → Huy hiệu & giấy chứng nhận**.

## Phonics, tự đọc to, trò chuyện với Bix, chơi cùng bố mẹ

- **Phonics** (ABC → 🔊 Sounds, `src/screens/phonics.ts`, nội dung `content/phonics.json`): 8 nhóm âm (s a t p i n · c k e h r m d · g o u l f b · j v w x y z qu · sh ch th ee oo · ai oa ie ar or · ng ow oi er ur · Tricky Words: the, I, go, said…). Xong cả 8 nhóm có giấy khen **Sounds Star**. Làm dở một nhóm thì lần sau mở lại đúng bước bé đang làm (thẻ nhóm có vạch tiến độ). Mỗi nhóm: làm quen âm → tìm âm → ghép âm (nghe c-a-t, chọn hình) → ghép chữ từ thẻ âm → đọc truyện nhỏ chỉ dùng âm đã học (+ vài từ "tricky" như the, is). Kiểm thử `tests/phonics.test.ts` bảo đảm mọi từ đều ghép được từ âm đã dạy.
- **Bé tự đọc to**: truyện từ Starters có nút 🎤 **My turn**; truyện phonics cũng vậy. Từ nào máy nghe thấy chuyển xanh (`src/lib/readcheck.ts`, dễ tính). Không có micro, hoặc máy 2 lần không nghe thấy gì, thì bố mẹ bấm "✓ Bé đã nói". Chạm đáp án, lật trang hay bấm "Read to me" là micro tắt ngay.
- **Talk with Bix** (nút 💬 Talk ở màn chính, `src/screens/talk.ts`, `content/talk.json`): trò chuyện theo kịch bản (bé nói hoặc chạm hình trả lời, Bix đáp theo câu bé chọn) và **luyện phần Nói Cambridge** theo bậc (chỉ và gọi tên trong tranh; tìm điểm khác; kể chuyện theo tranh; câu hỏi về bé). Mọi thứ chạy trên máy, không dùng AI hay máy chủ; Bix không hỏi tên, trường hay bạn của bé. **Hôm nay** có một bước nói mỗi ngày (bộ âm tiếp theo, luyện Nói hoặc trò chuyện). Lựa chọn AI thật: xem `docs/NGHIEN-CUU-TINH-NANG.md`, Đợt G.
- **🐢 Nghe chậm**: bé chạm lần hai vào cùng một từ/câu (nút loa, chữ trong truyện, thẻ chữ…) thì Bix đọc lại chậm hơn, kèm chú rùa nhỏ (`src/lib/tts.ts`). Chỉ áp dụng khi bé chạm, câu app tự nhắc lại vẫn đọc tốc độ thường.
- **Giọng Anh-Anh / Anh-Mỹ**: Khu bố mẹ → Giọng đọc & micro. Anh-Anh giống bài thi Cambridge; máy chưa có giọng đó thì app báo và dùng giọng tiếng Anh khác.
- **🎯 Practice** (đảo ngay trước đảo 🎓 Test, từ Starters): gom tối đa 8 từ bé hay chọn nhầm nhất của bậc (rồi đến từ chưa thuộc ở các bài đã học), nghe lại và tìm hình, tính như một lượt ôn tập.
- **3–5 tuổi học chậm mà chắc** (bậc 0 và 1, mỗi bậc 25 bài và một bài Tết):
  - Trong **Hôm nay**, mỗi bài là **ba buổi khác ngày**: 👂 nghe (nghe, làm theo, hát) → 📦 chơi (mở hộp tìm từ, chạm hình, làm theo) → 🎤 nói (nói, chạm hình, hát). Buổi chơi cách buổi nghe ít nhất 1 ngày, buổi nói cách buổi chơi ít nhất 2 ngày, xen giữa là bài mới; trung bình khoảng 3 ngày một bài (`nextVisit` trong `src/lib/today.ts`). Mở bài từ bản đồ thì vẫn học trọn bài.
  - **📦 Mở hộp** (`src/screens/lesson/peek.ts`): từ trốn trong hộp quà, Bix hỏi "Where's the pig?". Mở hộp nào Bix nói tên thứ trong hộp đó, không có lượt nào bị tính là chưa đúng.
  - **Trang chủ gọn**: nút Today thật to, các nút Stories, Games, Brain Lab, My World mở dần theo bài đã học, bản đồ chỉ hiện bài đã học và 2 bài kế tiếp. Các phần khác (âm, trò chuyện) vẫn đến qua Hôm nay. Bố mẹ đổi ở **Khu bố mẹ → Bậc học của bé → Màn hình chính của bé** ("Đủ mọi nút").
  - Kiểm thử: `tests/little.test.ts` (đi hết cả bậc theo từng ngày) và `tests/e2e/little.mjs`.
- **🧠 Brain Lab: toán, tư duy, khoa học bằng tiếng Anh** (nút Brain Lab trên trang chủ; `src/lib/lab.ts` sinh câu hỏi, `src/screens/lab.ts` màn hình, `src/art/lab.ts` hình vẽ). Muốn thay đồ cho Bix thì chạm vào chính Bix (👕) ở góc trang chủ.
  - **Think**: What's Next? (quy luật), In Order (xếp thứ tự), Guide Bix (ra lệnh từng bước bằng mũi tên; từ Starters thì lập cả kế hoạch rồi mới bấm Go!), Picture Puzzle (sudoku hình), Who Lives Here? (suy luận), Sort it!
  - **Maths**: Maths, Shapes, Measure (dài/ngắn, cao/thấp, nặng/nhẹ, thước), Fair Shares (chia đều, phân số), Bix's Shop (trả tiền, tiền thừa), Charts (biểu đồ, từ 4–5 tuổi), Groups (phép nhân, từ Starters), What time?
  - **Science**: Float or Sink? (đoán rồi thả vào nước), Grow!, Five Senses, Living Things, Day and Night, Made Of (từ Starters).
  - **At home**: Treasure Hunt (đi tìm đồ thật trong nhà) và Try it! (8 thí nghiệm nhỏ làm cùng bố mẹ, `src/lib/experiments.ts`; phần chuẩn bị, giải thích và lưu ý an toàn bằng tiếng Việt ở Khu bố mẹ).
  - Độ khó theo 5 bậc. Câu hỏi được đọc to, từ Starters có thêm chữ. Chưa đúng thì Bix gợi ý, lần thứ hai thẻ đúng sáng lên. Mỗi hoạt động bé tự nói hai câu (3–4 tuổi: một câu); không nói được cũng đi tiếp.
  - **Tự chỉnh độ khó, riêng từng trò** (`src/lib/labstep.ts`, có cả Maths và What time?): hai lượt liền gần như đúng hết ngay lần đầu thì lượt sau khó hơn một nấc; lượt nào đa số chưa đúng thì dễ lại ngay. Nhiều nhất 2 nấc so với bậc; bé chưa biết đọc không vượt quá mức Starters. Bé không thấy thông báo gì, bố mẹ thấy ở thẻ Brain Lab (⬆️ / ⬇️). Đổi bậc thì tính lại từ bậc mới.
  - **Hôm nay**: cứ hai lần đến bước trò chơi thì một lần là Brain Lab, lần lượt đổi nhóm môn. **Khu bố mẹ → Brain Lab**: bé đã làm gì, chỗ nào vững, chỗ nào cần giúp (theo số câu đúng ngay lần đầu), nút in **Phiếu toán & tư duy** theo bậc, mỗi lần in một đề khác, có trang đáp án.
  - Kiểm thử: `tests/lab.test.ts` (mọi câu hỏi giải được và chỉ có một đáp án) và `tests/e2e/lab.mjs` (chơi hết mọi hoạt động ở cả 5 bậc).
- **Trò chơi mới** (Games, `src/screens/games2.ts`): **👂 Which one?** (từ 4–5 tuổi; ba trò này cũng xuất hiện ở bước trò chơi của **Hôm nay** và được tính vào bảng 4 kỹ năng): nghe một trong hai từ gần giống (ship/sheep, cat/cap, pen/pan, light/night, three/tree…), chạm đúng hình; sau mỗi câu Bix đọc cả hai từ để bé nghe khác biệt. **🕐 What time?** (từ Starters; nay nằm trong 🧠 Brain Lab): nghe giờ, chọn đồng hồ đúng: Starters giờ chẵn, Movers thêm "half past", Flyers thêm "quarter past/to"; chọn nhầm thì Bix đọc giờ của đồng hồ đó. **🧱 Bix's Tower** (từ Starters): đoán từ theo hình, chọn từng chữ cái; chữ đúng thêm một khối vào tháp, chữ không có thì "Not in this word!"; không bao giờ thua.
- **Trò chơi đợt L** (Games, `src/screens/games3.ts`; cũng có ở bước trò chơi của **Hôm nay** và bảng 4 kỹ năng):
  - **🧩 Grammar** (từ Starters): một câu có chỗ trống, chọn 2–3 từ nhỏ. Starters: a/an, cat/cats, is/are, he/she, can/can't, in/on/under; Movers thêm was/were, quá khứ, so sánh -er; Flyers thêm will, have … ever. Bix đọc câu, chọn xong thì đọc lại cả câu.
  - **🔢 Maths**: đếm (3–4 tuổi đến 5, 4–5 tuổi đến 10), cộng, bớt ("Bix eats two!"), nhóm nào nhiều hơn, nghe số (Starters 11–20, Movers phân biệt 13/30).
  - **🧺 Sort it!**: xếp 6 hình vào 2 giỏ (Animals hay Food?), rồi 3 lượt tìm hình khác loại (từ 4–5 tuổi). Chỉ dùng từ của bậc đang học và các bậc trước; bỏ những từ thuộc hai nhóm (chicken, orange…).
  - **🎵 Songs**: mọi bài vè của các bài bé đã học (99 bài vè ở cả 5 bậc, có giai điệu khi bật nhạc); bài chưa học hiện ổ khoá, học xong thì mở.
- **📚 Little Books** (ABC → 🔊 Sounds → 📚): kệ sách gồm truyện nhỏ của mọi nhóm âm bé đã học xong (mỗi nhóm 1 truyện trong bài + 2 truyện thêm, tất cả chỉ dùng âm đã dạy và từ khó). Bé đọc lại hoặc tự đọc to (🎤); đọc xong có ⭐ trên bìa.
- **Talk with Bix** có 14 cuộc trò chuyện (có trường học, sinh nhật, đồ chơi, sở thú, quần áo cho Starters; thể thao, chơi làm bác sĩ, kỳ nghỉ cho Movers).
- **🎤 What's this?** (bước 8–10 giây trong bài học, từ 4–5 tuổi, `src/screens/lesson/recall.ts`): chỉ có hình, bé tự nói từ cũ mà không nghe Bix nói trước. Khu bố mẹ đếm số từ bé tự nói được.
- **Nói cả câu**: trong Talk, bé chọn "Blue" thì Bix nói "My favourite colour is blue!"; mỗi cuộc có một lần bé nói theo cả câu (trường `full` và `echo` trong `content/talk.json`).
- **✨ Magic** (nút Magic trên trang chủ; `src/screens/magic.ts`): sáu hoạt động mà lời nói của bé làm ra việc.
  - **Magic Words** (`src/lib/magic.ts`): bé nói gì, tranh hiện nấy: "a cat", "a big blue fish", "the cat is sleeping on the bed", "it's raining". Máy hiểu bằng danh sách từ có sẵn (28 vật, 10 màu, 2 cỡ, 9 hành động, vị trí, thời tiết), không dùng AI; từ nói ngược ("cat black") vẫn hiểu và Bix nói lại cho đúng: "A black cat!". Bix hỏi thêm theo bậc (cỡ → màu, hành động → vị trí). Chưa nói được thì chạm thẻ hình. Giữ 12 tranh mới nhất. Thêm vật: một dòng trong `THINGS`, rồi thu giọng.
  - **Teach Bix** (`src/lib/teach.ts`, `src/screens/teach.ts`): bé dạy Bix 4 từ, rồi Bix tự đoán và nhầm một nửa để bé sửa. Bix quên từ đã học sau 1, 3, 7, 21, 60 ngày, nên từ cũ quay lại đúng lúc.
  - **Adventures** (`src/lib/quest.ts`, `src/screens/quest.ts`): 6 chuyến, mỗi chuyến 5 chỗ phải nói mới đi tiếp ("Open the door, please!"). Bậc 0–1 chỉ cần một từ; từ Starters là cả câu. Xong chuyến trước mới mở chuyến sau. Thêm chuyến: thêm vào `QUESTS`.
  - **Magic Cards** (`src/lib/cards.ts`, `src/screens/cards.ts`): in thẻ ở khu bố mẹ → Phiếu bài tập in → 📷 Thẻ phép thuật, bật "Cho phép camera" ở cùng chỗ. Mã trên thẻ chỉ chứa chữ của từ (`B/CAT`). Camera tắt khi rời trò chơi hoặc rời app; hình chỉ đọc mã ngay trên máy (thư viện jsQR), không lưu, không gửi. Máy chủ phải cho phép camera: `Permissions-Policy` trong `deploy/bix-english.caddy`.
  - **My Shop** (`src/lib/shop.ts`, `src/screens/shop.ts`): bé là người bán. Khách hỏi mua ("Two apples, please!"), bé nghe rồi lấy đúng món, đúng số, đúng màu, và nói "Here you are!" (hoặc bấm 🛍️). Ba tiệm mở lần lượt: trái cây, bánh, đồ chơi. Bậc 0 mua một món; bậc cao mua 2–3 món và khách đổi ý ("Not a red car."). Lấy chưa khớp thì khách nhắc lại, không trừ gì.
  - **Bix Films** (`src/lib/film.ts`, `src/screens/film.ts`): 4 phim hoạt hình do app vẽ (không có file video), mỗi phim dừng hai lần để bé nói chuyện gì xảy ra tiếp, nên có 4 cái kết. Thêm phim: thêm vào `FILMS` (cú pháp của từng cảnh ghi ở đầu file), rồi thu giọng.
  - Kiểm thử: `tests/shows.test.ts`, `tests/e2e/shows.mjs`.
  - Trong **Hôm nay**: thứ Năm bước nói là Teach Bix (bậc 0: trong trò chơi); Magic Words, Adventures, My Shop và Bix Films vào vòng trò chơi. Kiểm thử: `tests/magic.test.ts`, `tests/e2e/magic.mjs`.
- **🦜 Echo và 🎙️ My voice: bé nghe lại giọng mình** (`src/lib/recorder.ts`, `src/screens/echo.ts`): Echo ở mục Games có 5 câu, Bix nói, bé nói, rồi nghe hai giọng cạnh nhau. Nút **My voice** ở cuối truyện cho bé lồng tiếng cả truyện rồi xem lại như phim. Không chấm điểm. Giọng bé chỉ nằm trong bộ nhớ của màn hình đang mở: không ghi ra file, không gửi, rời màn hình là mất; micro đóng sau mỗi câu. Chưa đưa vào **Hôm nay** cho tới khi thử xong trên máy thật.
- **Tranh vẽ và âm thanh** (lấy cách làm từ dự án autochess của cùng tác giả):
  - Phía sau mọi màn hình của bé có một khung cảnh vẽ (`src/art/scene.ts`): đồng cỏ, rừng, làng, vườn, đáy biển, đêm, Tết, phép thuật, phòng Brain Lab; bài học đổi cảnh theo chủ đề. Khu bố mẹ và phiếu in không có.
  - Tranh trong `public/art` (cây, nhà, mây, khách hàng) vẽ bằng Z-Image-Turbo (Apache 2.0), chỉ chọn tranh hiền, không quái vật, không vũ khí. Dùng qua `src/art/painted.ts`. Tranh để **dạy từ** vẫn là emoji, để mỗi từ luôn có một hình.
  - Âm thanh do app tự tạo từ công thức (`RECIPES` trong `src/lib/sfx.ts`, máy tạo tiếng ở `src/lib/synth.ts`): gỗ, chuông, dây đàn, tiếng vang nhẹ. Muốn to hay nhỏ hơn thì sửa `level` (dB). Giữ thấp hơn giọng Bix. Phim có tiếng nền khẽ theo cảnh (`src/lib/ambience.ts`), tắt khi bố mẹ tắt nhạc.
- **🌱 Grow it! (từ đơn lên câu)** (`src/lib/grow.ts`, `src/screens/grow.ts`): 25 câu dài dần qua các ngày: "A cat." → "A small cat." → "The small cat is sleeping." → "The small cat is sleeping on the bed." Mỗi lượt 3 câu: xem câu lớn lên, tìm đúng tranh (hai tranh kia chỉ khác một chi tiết), xếp các mảnh theo thứ tự tiếng Anh, rồi nói. 3–4 tuổi dừng ở hai từ, 4–5 tuổi ở câu có hành động, từ Starters mới thêm nơi chốn. Câu dài thêm sau 1 rồi 2 ngày; nói đủ rồi thì quay lại sau 7, 21, 60 ngày. Trong **Hôm nay**: cứ ba ngày một lần, thay cho bước nói (sau 3 bài đầu). Thêm câu: thêm một dòng vào `GROWS`, rồi thu giọng.
- **✏️ Make a story (bé tự làm truyện)** (kệ Stories; `src/lib/mystory.ts`, `src/screens/make.ts`): bé chọn ai, đi đâu, tìm thấy gì, kết thúc thế nào (1.152 cách), app ghép vào câu soạn sẵn, không dùng AI. Máy chỉ lưu các lựa chọn, giữ 24 truyện mới nhất. Bậc 0–1 câu ngắn ở hiện tại, từ Starters kể "One day…". Mỗi trang có 🎤 để bé nói lại. In thành sách nhỏ 2 trang A4: khu bố mẹ → Phiếu bài tập in.
- **🌙 Bedtime (nghe trước khi ngủ)** (nút 🌙 ở Stories và ở màn hình hết giờ; `src/lib/bedtime.ts`, `src/screens/sleep.ts`): màn hình đen, Bix kể các truyện bé đã mở và truyện bé tự làm, xen bài vè đã học, nhỏ tiếng dần và tự dừng sau 10, 15 hoặc 20 phút (kể nốt truyện đang dở). Không tính vào giờ học. Màn hình được giữ sáng (đen) trong lúc nghe; nếu bố mẹ tắt màn hình, app vẫn cố phát tiếp nhưng tuỳ máy.
  - Kiểm thử ba phần này: `tests/grow-story-night.test.ts` và `tests/e2e/make.mjs`.
- **🧑‍🏫 Tell Bix!** (Games, `src/screens/tell.ts`): bé làm cô giáo, ra lệnh "Jump!", "Go to sleep!" thì Bix làm theo.
- **Chịu được đời thật** (`tests/e2e/robust.mjs`): mở hai cửa sổ vẫn giữ tiến độ của cả hai; mạng yếu thì giọng máy nói thay ngay; bài học dở trong ngày học tiếp từ phần đang dở; máy bật qua đêm thì sáng ra chơi được; ẩn app thì Bix im; khôi phục nhầm có nút lấy lại. Trẻ không chạm gì 12 giây, Bix nhắc lại câu cuối một lần.
- **Trang chủ ba tầng** (`src/styles/home.css`): Bix cạnh nút Today to, bản đồ đảo ở giữa (đảo nên học tiếp to hơn, tên vàng), các cửa vào nằm trên dải cỏ dưới cùng, chia hai nhóm: học và chơi, đồ của bé.
- **Vừa màn hình** (`src/styles/fit.css`, nạp cuối cùng): các chỉnh sửa bố cục cho tablet thấp và điện thoại.
- **Âm phonics** (`scripts/phonics-sounds.py`): mười âm như /s/, /f/, /l/ tạo riêng từ ký hiệu âm, chạy lại sau mỗi lần thu toàn bộ giọng.
- **Bix cử động** (`src/art/moves.ts`, `src/styles/moves.css`): Bix tự làm động tác của câu lệnh (vỗ tay, chạm mũi, ngủ…), đoán từ chữ trong câu.
- **🔎 Nhiệm vụ nhỏ** (`content/missions.json`): học xong Hôm nay, Bix giao một việc ngoài màn hình ("Find something red! Show Mum or Dad!"), kèm dòng tiếng Việt.
- **🏮 Bài theo mùa**: thêm `"season": "tet"` vào bài. Bài Tết (bậc 0 và 1) chỉ hiện quanh Tết Âm lịch; từ đã học vẫn được ôn quanh năm.
- **Mở trong Zalo/Messenger** (`src/screens/inapp.ts`): app nhắc mở bằng Chrome, vì trình duyệt trong Zalo không có micro và dễ mất tiến độ.
- **👋 Hello!** (bước đầu tiên của **Hôm nay**, khoảng 30 giây, `src/screens/circle.ts`): như giờ chào buổi sáng ở lớp: hôm nay thứ mấy (từ 4–5 tuổi; tới Starters ô hôm nay sáng lên), thời tiết, con thấy thế nào. Bix nói mẫu cả câu ("It's sunny!", "I'm tired.") để bé nói theo. Báo cáo tuần có mục **💛 Bé chào Bix mỗi ngày** (cảm xúc bé chọn từng ngày).
- **🧭 Xếp bậc và lên bậc** (Khu bố mẹ → Bậc học, `src/screens/placement.ts`): bài xếp bậc khoảng 3 phút do bé làm (mỗi bậc 4 câu nghe chọn hình, từ Starters có 2 câu đọc chữ; đúng 3/4 thì sang bậc sau). Bé không bị báo đúng/sai; kết quả và nút chọn bậc hiện cho bố mẹ. Khi bé đạt bài thi thử hoặc học xong mọi bài của bậc, khu bố mẹ gợi ý **⬆️ Lên bậc tiếp theo** (bấm "Để sau" để ẩn).
- **Nghĩa tiếng Việt cho bố mẹ**: mỗi từ trong ngân hàng có trường `vi` (ví dụ `"vi": "con voi"`). Chỉ hiện ở khu bố mẹ, báo cáo tuần, trang đáp án phiếu in và danh sách đọc Bingo; màn hình của bé vẫn hoàn toàn tiếng Anh.
- **Play Together** (Games → 🧒👩 Play Together, `src/screens/duo.ts`): 2 người trên một máy — Quick Tap (bấm chuông trả lời), You Be Bix (một người tả, người kia đoán), Say It! (một người nói, người kia chấm 👍). Cả hai luôn được khen, không có người thua.
- **✏️ Write** (ABC → ✏️ Write, hoặc chạm một chữ rồi ✏️; `src/screens/trace.ts`, nét chữ `src/lib/strokes.ts`): bé tô chữ bằng ngón tay, từng nét theo thứ tự. Chấm xanh có số là chỗ bắt đầu, quả bóng vàng chạy trước chỉ đường, nét tô đến đâu tô màu đến đó. Nhấc tay giữa chừng vẫn giữ phần đã tô; vẽ lung tung hay ngược chiều thì không tô màu, không bao giờ báo "sai". Có 4 loại: chữ thường **a**, chữ hoa **A**, chữ số **123** (0–10, kèm hình đếm táo) và từ ngắn **cat** (20 từ ghép được từ các âm đầu: cat, dog, sun…; tô xong Bix đánh vần từ). Nét chữ là chữ in đơn giản trên 4 đường kẻ.
- **4 kỹ năng** (khu bố mẹ và báo cáo tuần, `src/lib/skills.ts`): nghe, nói, đọc, viết, mỗi kỹ năng một thanh tiến độ theo bậc đang học, tính từ dữ liệu app đã có (chọn đúng hình, nói được, đánh vần, phần Đọc & Viết, phonics, tô chữ, phiếu in, thi thử), kèm gợi ý kỹ năng nên tập thêm.
- Báo cáo tuần có mục **Cùng bố mẹ**: số lượt Chơi cùng nhau và số phiếu bài tập đã in.
- Lượt nói dùng chung: `src/screens/mic.ts` (micro → kiểm tra → "Try again!" → "Good try!"; không có nhận dạng giọng nói thì hiện nút cho bố mẹ).

## Lần đầu mở app

Máy chưa có tiến độ nào thì app mở **màn chào cho bố mẹ** (`src/screens/welcome.ts`) thay cho nút ▶: giới thiệu ngắn → tên và tuổi của bé (tuổi gợi ý bậc: 3 → bậc 0, 4 → bậc 1, 5–6 → Starters, 7–8 → Movers, 9+ → Flyers) → thời gian học mỗi ngày (mặc định 15 phút) → thử loa và micro → xong. Bước nào cũng bỏ qua được và đổi lại trong khu bố mẹ. Máy đã có tiến độ, hoặc mở bằng đường link bài học của cô giáo (`?unit=…`), thì không hiện màn này.

## Hình emoji giống nhau trên mọi máy

App kèm sẵn tệp `public/fonts/bix-emoji.woff2` (460 KB, chỉ các emoji app dùng, lấy từ **Noto Color Emoji** của Google, giấy phép SIL OFL 1.1 cho phép dùng thương mại, bản giấy phép kèm ở `public/fonts/LICENSE-bix-emoji.txt`), nên Samsung, Xiaomi hay máy Android cũ đều hiện cùng một hình, kể cả khi offline. Chrome 108+ và Firefox dùng tệp này; Safari (iPad/iPhone) vẫn dùng emoji của Apple. Thêm emoji mới vào nội dung thì tạo lại tệp: xem đầu `scripts/emoji-font.py` (bộ test `tests/emoji-font.test.ts` báo nếu quên).

## Giọng đọc của Bix (Emma, tạo sẵn)

Bix đọc bằng giọng **Emma** (Microsoft Azure, giọng HD Anh-Mỹ). Shin đã chọn giọng này trong 14 giọng nghe thử của Google Gemini và Microsoft Azure. Khoảng 14.000 câu/từ của app (cả câu trong nội dung lẫn câu app tự ghép như “Where is the ruler?”, ngày, giờ, ngữ pháp, toán) được tạo **một lần** thành tệp mp3 trong `public/audio/`; app chỉ phát các tệp này, nên khi bé dùng **không gửi gì đi đâu** và vẫn chạy khi không có mạng.

- Câu có tệp thì phát tệp (câu dài phát từng câu nhỏ). Phần nào chưa có tệp (ví dụ tên bé trong “How are you today, Shin?”) thì giọng đọc của máy nói phần đó, nên Bix không bao giờ im lặng. Nút “🤖 Thử giọng của máy” trong khu bố mẹ kiểm tra máy có giọng đọc tiếng Anh không. Nút 🐢 (chạm lần hai) phát chậm lại.
- Khu bố mẹ → Giọng đọc & micro: bật/tắt giọng Emma (tắt để nghe giọng Anh-Anh của máy) và xem đã tải bao nhiêu câu để dùng offline.
- Tệp giọng không nằm trong gói cài đặt của service worker: app tải dần trong nền khi có mạng (bỏ qua khi máy bật tiết kiệm dữ liệu) và giữ trong bộ nhớ riêng `efk-audio-…`, không tải lại mỗi lần app cập nhật.

**Khi thêm hoặc sửa câu trong nội dung**, tạo tệp cho câu mới rồi cập nhật danh sách:

```bash
node scripts/tts-azure.mjs --all --voice "en-US-Emma:DragonHDLatestNeural" --batch 24   # chỉ tạo câu còn thiếu, 24 câu mỗi lần gọi
node scripts/voice-lines.mjs --manifest                                      # cập nhật public/audio/manifest.json
```

Cần khoá Azure Speech (gói miễn phí F0, 0,5 triệu ký tự/tháng; cả app khoảng 330.000 ký tự): trên máy tính đặt `AZURE_SPEECH_KEY` (và `AZURE_SPEECH_REGION`, mặc định `southeastasia`). `scripts/tts-gemini.mjs` là công cụ tương tự cho Google Gemini (dùng để nghe thử). `node scripts/voice-lines.mjs > voice-lines.csv` liệt kê mọi câu kèm tên tệp (câu app tự ghép lấy từ `scripts/voice-code-lines.mjs`, chạy chính mã của app trong trình duyệt ẩn nên cần Playwright), nếu sau này muốn thay bằng giọng người thu thật.

## Cách chấm điểm phần Nói

- Chấm **dễ**: đúng nếu **bất kỳ** phương án nhận dạng nào (cả kết quả tạm thời) chứa từ mục tiêu, hoặc gần giống (sai 1–2 chữ cái tuỳ độ dài từ), hoặc có “khung phụ âm” giống nhau.
- **Không bao giờ báo “sai”**: lần 1 chưa khớp thì Bix nói “Try again!”; lần 2 thì “Good try! Let's go on.” rồi sang từ khác.
- Khi máy không thu được giọng (trình duyệt không hỗ trợ, chưa cấp quyền micro, mất mạng), sẽ hiện 2 nút nhỏ cho bố mẹ: **“✓ Bé nói đúng”** / **“↻ Thử lại”**. Khi máy nghe ra từ khác, 2 nút này cũng hiện để bố mẹ chấm lại.

## App tiếng Trung cho người lớn (`zh/`)

App riêng, chung kho mã và chung lần build: `npm run build` tạo thêm `dist/zh/`, nên lệnh cập nhật VPS như cũ là có, mở ở `<tên miền>/zh/`. App của bé không có link sang đây; tiến độ và bộ nhớ offline của hai app tách riêng. Thiết kế: `docs/superpowers/specs/2026-12-31-tieng-trung-ban-thu-design.md`.

- Chạy thử: `npm run dev:zh`. Kiểm thử: `tests/zh.test.ts`, `tests/e2e/zh.mjs` (cần `npm run build` trước).
- Nội dung: 5 bài phát âm, 21 bài HSK 1, 13 bài HSK 2, 26 bài HSK 3 và 40 bài HSK 4 (đủ từ của bốn cấp, thêm vài tên riêng và từ phụ). Bài 1 đến 5 là JSON viết tay; từ bài 6, sửa `zh/content/src/hsk1.txt`, `hsk2.txt`, `hsk3.txt`, `hsk4-1.txt` đến `hsk4-4.txt` rồi chạy `python3 scripts/zh-lessons.py --check` (tự ghép pinyin, báo chữ dùng trước khi dạy; cách ghi nằm đầu script).
- Luyện thêm (`zh/src/more.ts`): 20 bài đọc (`zh/content/src/more/doc.txt`), 10 tình huống (`noi.txt`), 18 đoạn nghe tốc độ thật (`nghe.txt`, `zh/src/hear.ts`, thu bằng hai giọng khác), gõ pinyin bằng bàn phím riêng của app (`zh/src/typing.ts`; bàn phím Telex sẽ biến "wo" thành "ươ").
- Hình (`zh/src/art.ts`): mọi hình chủ đề và mặt nhân vật là SVG tự vẽ trong mã, không tải ảnh ngoài. Thêm bài mới thì thêm tên hình vào `LESSONS` (hoặc `MORE`). Phong cách cho người lớn: màu trầm như tranh in, không hoạt hình.
- Nghe rảnh tay và Từ hay quên (`zh/src/free.ts`), giao diện tối (`zh/src/theme.ts`, biến màu đầu `style.css`), chuyển tiến độ sang máy khác bằng tệp (`backup`, `restore` trong `zh/src/store.ts`; chỉ gộp, không ghi đè).
- Thi thử (`zh/src/exam.ts`): đề HSK 1 đến 4 ghép ngẫu nhiên từ bài học, có bấm giờ, ba phần nghe, đọc, viết câu tính điểm ngang nhau. Đề ngắn hơn đề thật và không phải đề chính thức.
- Thêm hoặc sửa bài xong thì chạy `scripts/zh-assets.py` (font, nét chữ) và `node scripts/zh-voice.mjs` (giọng Azure, chỉ thu câu còn thiếu). Test báo nếu thiếu.
- Tra từ: `zh/src/dict.ts`. Bài kiểm tra trình độ: `zh/src/level.ts`. Giọng đọc không tải hết lúc cài: mở bài nào lưu bài đó, hoặc tải hết trong Cài đặt.
- `scripts/zh-tones.mts` đo thanh điệu các bản thu một âm.
- Phần Nói chỉ kiểm tra âm, không chấm thanh. Thanh xem ở mục Soi giọng, tính ngay trên máy.

## Thử trước khi lên VPS

### Bước 1: trên máy tính (5 phút)

```powershell
git clone https://github.com/pichu124/english-for-kids.git
cd english-for-kids
npm install
npm test
npm run dev
```

Mở Chrome ở `http://localhost:5173`. Micro chạy được vì `localhost` được Chrome coi là an toàn. Bấm F12 rồi Ctrl+Shift+M, chọn khung 1280×800 nằm ngang để xem gần giống tablet. Giọng đọc trên Windows khác Android, nên nghe thử thật phải dùng tablet.

### Bước 2: trên tablet thật, qua đường hầm Cloudflare (không cần VPS, không cần tài khoản)

Cách này giống `docs/PHEP-THU-DIEN-THOAI.md` bên casa-mamnon. Cài một lần: `winget install --id Cloudflare.cloudflared`.

```powershell
npm run thu                                      # cửa sổ 1: build rồi chạy bản build ở cổng 4173
cloudflared tunnel --url http://localhost:4173   # cửa sổ 2: in ra https://<ngẫu-nhiên>.trycloudflare.com
```

Mở địa chỉ `https://….trycloudflare.com` bằng Chrome trên tablet. Có HTTPS nên micro, offline và "Thêm vào màn hình chính" đều thử được. Làm theo checklist bên dưới.

- Máy tính phải bật và hai cửa sổ phải mở trong lúc thử. Mỗi lần chạy lại, địa chỉ đổi khác.
- Ai có link đều mở được trong lúc đường hầm chạy. App không có dữ liệu trên máy chủ nên không lộ gì, nhưng thử xong vẫn nên tắt cả hai cửa sổ (Ctrl+C).
- Tiến độ của bé gắn với tên miền: những gì học trên link thử **không** chuyển sang bản VPS. Thử xong thì gỡ icon app thử trên tablet (giữ icon → Gỡ cài đặt) để khỏi nhầm với bản thật.
- Windows có thể hỏi quyền tường lửa cho Node: chọn Huỷ cũng được, vì đường hầm nối vào `localhost`.

## Triển khai

**Chọn: VPS InterData** (máy chung với CASA Mầm non và Chăm sóc lead). Xem **`docs/TRIEN-KHAI-VPS.md`**: lấy mã, build, thêm một tệp Caddy riêng, kiểm, cập nhật bằng `~/cap-nhat-bix.sh`, quay lui, gỡ. App là trang tĩnh: không chạy dịch vụ, không mở cổng, không có dữ liệu trên máy chủ.

Cách khác: Vercel. `vercel.json` đã có sẵn. Vào vercel.com → Add New… → Project → chọn repo, dùng tên miền Production `*.vercel.app` (bản Preview có thể bắt đăng nhập).

Cả hai cách gửi kèm header bảo mật, trong đó có **Content-Security-Policy**: trang chỉ chạy mã, kiểu chữ và hình của chính nó, không gọi tới máy chủ nào khác, không cho trang khác nhúng vào. Bản cài sẵn trên tablet nhận header mới ở lần cập nhật mã kế tiếp.

## Checklist thử thật trên tablet (Chrome Android)

- [ ] Mở link HTTPS → bấm ▶ → Bix chào và **có tiếng** (nếu không có tiếng: tăng âm lượng media; cài giọng Google English US trong Cài đặt → Chuyển văn bản thành giọng nói).
- [ ] Bố mẹ → Giọng đọc & micro → **Thử micro**: cho phép micro, nói “dog”, thấy chữ máy nghe được.
- [ ] ⋮ → **Thêm vào màn hình chính** → mở từ icon: chạy toàn màn hình, nằm ngang.
- [ ] Học trọn một bài: nghe 6 từ, nói 6 từ, chơi 6 lượt, nhận khối.
- [ ] Tắt hẳn app rồi mở lại: sao và khối vẫn còn.
- [ ] Bật chế độ máy bay → mở app: vẫn học được; phần nói hiện 2 nút cho bố mẹ chấm.
- [ ] Thế giới của bé: kéo khối vào lưới, kéo khối ra ngoài để cất lại.
- [ ] Đặt giới hạn 5 phút → hết giờ thì Bix đi ngủ.

## Quyền riêng tư

Trang **Chính sách quyền riêng tư** và **Điều khoản sử dụng** (tiếng Việt) nằm ngay trong app (`src/screens/legal.ts`): mở ở Khu bố mẹ → Quyền riêng tư, ở màn chào lần đầu, hoặc bằng đường link `https://<tên miền>/?legal=privacy` và `?legal=terms` (dán vào trang Google Play / App Store). Trước khi phát hành: điền email liên hệ vào `CONTACT_EMAIL` trong file đó, và nên nhờ luật sư xem bản cuối. Nội dung phải luôn đúng với những gì app làm; sửa text thì đổi ngày `UPDATED`.


- Không tài khoản, không backend, không quảng cáo, không công cụ thống kê bên thứ ba.
- Tiến độ, tên bé, nhật ký chỉ lưu trong `localStorage` của máy.
- App không lưu và không gửi bản ghi âm. Echo và My voice giữ giọng bé trong bộ nhớ tạm để phát lại ngay, rời màn hình là mất. Khi bé bấm micro, **Chrome** gửi âm thanh tới dịch vụ nhận dạng giọng nói của Google để chuyển thành chữ (đây là cách Web Speech API hoạt động trên Chrome). App chỉ giữ lại phần chữ (ví dụ “dog”) để bố mẹ xem.

## Để sau (không làm ở bản 0)

- Bản 1: đồng bộ tiến độ lên Supabase, báo cáo tuần, API chấm phát âm (Azure Pronunciation Assessment / SpeechSuper).
- Bản 2: hội thoại AI trong phạm vi từ đã học; thêm chủ đề theo sách giáo khoa lớp 1–2.
