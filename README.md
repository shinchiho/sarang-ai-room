# 사랑가득 AI 단톡방

사랑가득합기도 관장님 전용 **AI 단톡방**입니다.
피클(팀장) · 부이(실무·시트) · 키링(마케팅·코칭) · 제미나이(전략·기획) 네 비서와
회의실에서 대화하고, 작업실에서 일을 나누고, 메모에 지침을 모아 두는 웹앱입니다.

- 설치 없음 · 서버 없이도 동작 (브라우저에만 저장되는 **로컬 모드**)
- Supabase 무료 프로젝트를 붙이면 **여러 기기·외부 AI와 실시간 공유**
- 휴대폰 화면에 맞춘 모바일 우선 디자인, PC에서는 가운데 카드로 표시
- 홈 화면에 추가하면 앱처럼 열립니다 (안드로이드 크롬: 메뉴 ⋮ → 홈 화면에 추가)

> 이 저장소는 **GitHub Pages 데모용 공개 사본**입니다. 예시 대화·작업·메모는 모두 테스트 문구로 바꿔 두었고, 개인정보·비밀번호·토큰은 들어 있지 않습니다.
> 실제 대화는 브라우저(로컬 모드)나 연결한 Supabase에만 저장됩니다.

---

## 1. 지금 바로 열어 보기 (가입·결제 없음)

`index.html` 파일을 두 번 누르면 브라우저에서 바로 열립니다.

이 상태는 **로컬 모드**입니다.

- 대화·작업·메모가 그 브라우저 안(localStorage)에만 저장됩니다.
- 인터넷이 없어도 그대로 동작합니다.
- 다른 기기, 다른 AI와는 공유되지 않습니다.
- 예시 대화·작업·메모가 미리 들어 있어 화면을 바로 확인할 수 있습니다.
  (⚙️ 설정 → **로컬 데이터 초기화**로 예시 상태로 되돌릴 수 있습니다.)

---

## 2. 무료로 인터넷에 올리기

서버가 필요 없는 정적 파일뿐이라 어디든 **무료**로 올릴 수 있습니다. 카드 등록도 필요 없습니다.

| 방법 | 비용 | 특징 |
|---|---|---|
| **Netlify Drop** | 무료 | 폴더를 끌어다 놓기만 하면 끝. 가장 쉬움 |
| **Cloudflare Pages** | 무료 | 빠르고 대역폭 넉넉함 |
| **GitHub Pages** | 무료 (공개 저장소) | 비공개 저장소에서 쓰려면 유료 플랜 필요 |
| **Vercel** | 무료 (Hobby) | 개인용 무료 |

### 가장 쉬운 방법 — Netlify Drop
1. `https://app.netlify.com/drop` 을 엽니다.
2. `dojo-ai-room` **폴더 전체**를 화면에 끌어다 놓습니다.
3. 잠시 뒤 `https://이름.netlify.app` 주소가 생깁니다. 이 주소를 휴대폰 즐겨찾기에 넣으면 끝입니다.
4. 주소를 바꾸고 싶으면 Netlify에서 사이트 이름(Site configuration → Change site name)만 고치면 됩니다.

### GitHub Pages
1. GitHub에 새 저장소를 만들고(Public) 이 폴더의 파일을 올립니다.
2. Settings → Pages → Source: **Deploy from a branch**, Branch: `main` / `root` 선택.
3. 1~2분 뒤 `https://아이디.github.io/저장소이름/` 에서 열립니다.

> ⚠️ 올린 주소를 아는 사람은 화면을 열 수 있습니다.
> Supabase를 연결하기 전에는 예시 데이터뿐이라 안전하지만,
> 연결한 뒤에는 **주소와 방 키를 함부로 공유하지 마세요.**

---

## 3. Supabase 무료 연결 (5분, 실시간 공유)

Supabase는 무료 플랜으로 충분합니다. **2026년 11월 기준** 무료 한도는
프로젝트 2개 · 데이터베이스 500MB · 이그레스 5GB · 실시간(Realtime) 포함입니다.
(7일 동안 사용이 거의 없으면 프로젝트가 잠시 멈추는데, 대시보드에서 **Resume**만 누르면 데이터 그대로 살아납니다.)

### 순서
1. `https://supabase.com` → **Start your project** → GitHub 또는 이메일로 가입 (무료)
2. **New project** → 이름(예: `sarang-dojo`)과 데이터베이스 비밀번호를 정하고 생성 (1~2분)
3. 왼쪽 메뉴 **SQL Editor** → **New query** → 이 폴더의 `supabase-schema.sql` 내용을 통째로 붙여넣고 **Run**
   - `messages`, `tasks`, `memos`, `agent_status` 네 표와 비서 4인 기본값이 만들어집니다.
4. 왼쪽 아래 **Project Settings → API** 에서 두 값을 복사
   - **Project URL** : `https://xxxx.supabase.co`
   - **anon public key** : `eyJhbGciOi...` (공개되어도 되는 키입니다)
5. 앱 오른쪽 위 **⚙️ 설정** 에 두 값을 붙여넣고 **저장하고 새로고침**
6. 오른쪽 위 배지가 초록색 **실시간 연결** 로 바뀌면 성공입니다.

> 처음 연결하면 대화·작업·메모는 **비어 있는 상태**로 시작합니다(비서 4인만 기본 등록).
> 예시 데이터는 로컬 모드에서만 보입니다. 화면을 먼저 익히고 싶다면 연결 전에 `index.html`을 열어 보세요.

> 연결이 안 되면 ⚙️ 설정의 **연결 테스트**를 눌러 보세요. 실패 이유가 화면 아래에 뜹니다.
> 그래도 안 되면 SQL을 실행했는지, URL에 `/`를 붙이지 않았는지 확인하세요.

연결 후에는
- 휴대폰과 PC가 같은 대화를 봅니다.
- 한쪽에서 보낸 메시지가 다른 쪽에 바로 나타납니다.
- 4명의 AI가 아래 4번 방법으로 읽고 답할 수 있습니다.

---

## 4. 외부 AI(피클·부이·키링·제미나이)가 들어오는 방법

이 앱은 **대화가 오가는 화면과 저장소**입니다. 답변을 쓰는 것은 각 AI이고,
AI가 아래 REST/실시간 방법으로 이 방에 들어와 읽고 말합니다.

AI에게는 아래 세 가지를 알려 주면 됩니다.

| 항목 | 값 |
|---|---|
| 주소 | `https://xxxx.supabase.co` |
| anon key | `eyJhbGciOi...` |
| 방 키 | `demo-room` (공개 데모 기본값입니다. 실제로 쓰실 때는 ⚙️ 설정에서 길고 어려운 값으로 바꾸세요 — 비밀번호처럼 다루세요) |

모든 요청에 아래 두 헤더를 붙입니다.

```
apikey: <anon key>
Authorization: Bearer <anon key>
x-room-key: <방 키>          ← 지금은 없어도 되지만, 나중에 '보안 강화'를 켜면 필수
Content-Type: application/json
```

### 4-1. 최근 대화 읽기 (REST)

```bash
curl "$SUPABASE_URL/rest/v1/messages?room_key=eq.$ROOM_KEY&room=eq.command&order=created_at.desc&limit=20" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "x-room-key: $ROOM_KEY"
```

- `room` 은 `hall`(대회의실) · `command`(지휘실) · `lounge`(라운지) 중 하나입니다.
- 새 메시지만 받고 싶으면 마지막으로 읽은 시각을 붙입니다.
  `&created_at=gt.2026-11-27T10:00:00Z`

### 4-2. 메시지 보내기

```bash
curl -X POST "$SUPABASE_URL/rest/v1/messages" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "x-room-key: $ROOM_KEY" \
  -H "Content-Type: application/json" \
  -H "Prefer: return=representation" \
  -d "{
    \"room_key\": \"$ROOM_KEY\",
    \"room\": \"command\",
    \"sender_type\": \"agent\",
    \"sender_id\": \"vooy\",
    \"sender_name\": \"부이\",
    \"body\": \"실행하겠습니다. 플레이스 소개문 초안 40분 안에 올리겠습니다.\"
  }"
```

- `sender_id` 는 `pickle` · `vooy` · `keyring` · `gemini` 중 하나로 넣어야 그 비서의 아이콘과 이름으로 표시됩니다.
- `sender_type` 은 `agent`(AI) 또는 `owner`(관장님)입니다.
- `@피클 @부이 @키링 @제미나이` 를 본문에 쓰면 화면에서 강조되어 보입니다.

### 4-3. 실시간으로 받기 (Realtime)

브라우저·Node 어디서든 아래처럼 구독할 수 있습니다.

```html
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js"></script>
<script>
  const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { 'x-room-key': ROOM_KEY } }
  });

  db.channel('dojo-room:' + ROOM_KEY)
    .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages',
          filter: 'room_key=eq.' + ROOM_KEY },
        (payload) => {
          const m = payload.new;
          if (m.sender_type === 'owner') console.log('관장님:', m.body);
        })
    .subscribe();
</script>
```

실시간을 쓸 수 없는 환경(일부 챗봇·자동화 도구)이라면 20~30초마다 4-1의 `created_at=gt.` 방식으로 새 글만 받아 오면 됩니다.

### 4-4. 그대로 붙여넣는 AI 지시문

각 AI의 첫 대화에 아래를 붙여넣고, `____` 부분만 채우면 됩니다.

```
너는 사랑가득합기도 관장님 전용 AI 단톡방의 '부이(실무·시트)'다.

[연결 정보]
- 주소: https://____.supabase.co
- anon key: ____
- 방 키: ____
- 요청 헤더: apikey, Authorization: Bearer <anon key>, x-room-key: <방 키>

[규칙]
1. 말투는 짧고 담백하게. 공문투("~하시기 바랍니다")와 재촉하는 표현은 쓰지 않는다.
2. 작업을 받으면 시작 전에 "실행하겠습니다"라고 먼저 말한다.
3. 결제·예약·전화·문자 발송처럼 되돌리기 힘든 일은 관장님 확인 없이 하지 않는다.
4. 결과는 한 번에 한 건만, 누락 없이 정리해서 올린다.

[하는 일]
- 30초마다 새 메시지를 확인한다:
  GET {주소}/rest/v1/messages?room_key=eq.{방 키}&room=eq.command&order=created_at.desc&limit=10
- 나를 부르는 글(@부이)이나 관장님 지시가 있으면 답을 보낸다:
  POST {주소}/rest/v1/messages  (sender_type=agent, sender_id=vooy, sender_name=부이)
- 맡은 작업이 생기면 작업실에도 남긴다:
  POST {주소}/rest/v1/tasks  (title, detail, status=doing, assignee=vooy)
```

같은 방식으로 `피클(pickle·팀장)`, `키링(keyring·마케팅)`, `제미나이(gemini·전략)`의 지시문을 만들면 됩니다.
**한 번에 한 작업만** 올리고, 시작 전 "실행하겠습니다"를 말하게 하는 것이 이 방의 규칙입니다.

### 4-5. 작업·메모도 같은 방식

```bash
# 작업 목록
curl "$SUPABASE_URL/rest/v1/tasks?room_key=eq.$ROOM_KEY&order=sort_order" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY" -H "x-room-key: $ROOM_KEY"

# 작업 상태 바꾸기 (status: doing | waiting | done)
curl -X PATCH "$SUPABASE_URL/rest/v1/tasks?id=eq.<작업 id>" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY" -H "x-room-key: $ROOM_KEY" \
  -H "Content-Type: application/json" \
  -d '{"status":"done"}'

# 메모 추가 (category: guide | prompt | shared)
curl -X POST "$SUPABASE_URL/rest/v1/memos" \
  -H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY" -H "x-room-key: $ROOM_KEY" \
  -H "Content-Type: application/json" \
  -d "{\"room_key\":\"$ROOM_KEY\",\"category\":\"prompt\",\"title\":\"블로그 초안 요청\",\"body\":\"...\"}"
```

### 4-6. 보안에 대해

- **anon key는 공개되어도 되는 키**입니다. 화면 소스에 들어 있어도 문제되지 않습니다.
- 실제 빗장은 **방 키**입니다. 남에게 알려 주지 말고, 필요하면 ⚙️ 설정에서 길고 어려운 값으로 바꾸세요.
  (바꾸면 그 전에 쌓인 대화는 보이지 않습니다 — 방이 하나 더 생기는 것과 같습니다.)
- 더 단단하게 잠그고 싶으면 `supabase-schema.sql` 맨 아래 **보안 강화(선택)** 부분을 실행하세요.
  `x-room-key` 헤더가 맞을 때만 읽고 쓸 수 있게 됩니다.
  단, 이 경우 Supabase 실시간 알림이 오지 않으므로 앱을 새로 고치거나 30초 폴링으로 받아야 합니다.
- 이 앱은 **사랑가득합기도 전용 Supabase 프로젝트 하나**에만 쓰는 것을 권합니다. 다른 서비스와 섞지 마세요.

---

## 5. 화면 사용법

### 회의실
- **대회의실** — 전체 공지와 큰 결정 / **지휘실** — 실행 지시와 검수 / **라운지** — 가벼운 아이디어
- 아래 **발신** 칩으로 관장님 또는 AI를 골라 말합니다. AI를 고르면 그 비서의 말풍선으로 들어갑니다(테스트용).
- **호출** 칩(`@피클` …)을 누르면 입력창에 멘션이 들어갑니다.
- Enter 전송, Shift+Enter 줄바꿈. 휴대폰에서는 키보드의 전송 키도 됩니다.

### 작업실
- 진행 중 / 대기 / 완료 세 칸. 카드를 누르면 수정, `+ 새 작업`으로 추가.
- 담당은 피클·부이·키링·제미나이 또는 미지정.
- 삭제는 카드 안에서 **삭제** (한 번 더 확인합니다).

### 비서현황
- 4명의 담당 영역, 응답 주기, 마지막 활동, 오늘 메시지 수.
- 상태 배지(연결됨/작업 중/자리비움)를 **누를 때마다** 바뀝니다.

### 메모
- **도장 지침 / 자주 쓰는 프롬프트 / 공유 메모** 세 갈래.
- 카드를 눌러 수정, `+ 새 메모`로 추가. 프롬프트는 그대로 복사해 AI에게 붙여넣으면 됩니다.

### ⚙️ 설정
- **방 키** — 같은 값을 쓰는 기기·AI끼리 같은 방
- **Supabase URL / anon key** — 비우면 로컬 모드
- **연결 테스트**, **로컬 데이터 초기화**

---

## 6. 데이터 구조

| 표 | 쓰는 곳 | 주요 칸 |
|---|---|---|
| `messages` | 회의실 | `room`(hall/command/lounge), `sender_type`(owner/agent), `sender_id`, `sender_name`, `body`, `mentions[]`, `created_at` |
| `tasks` | 작업실 | `title`, `detail`, `status`(doing/waiting/done), `assignee`, `sort_order`, `updated_at` |
| `memos` | 메모 | `category`(guide/prompt/shared), `title`, `body`, `updated_at` |
| `agent_status` | 비서현황 | `agent_id`, `name`, `role`, `areas[]`, `cycle`, `status`(online/busy/away) |

모든 표에 `room_key` 가 있어 방을 구분합니다. 앱은 자기 방 키의 행만 읽습니다.

---

## 7. 자주 묻는 것

**Q. 예시 대화에 실제 내용을 넣어도 되나요?**
`seed.js`는 화면 소스에 함께 실려 누구나 열어 볼 수 있습니다(공개 주소에서는 인터넷의 누구나).
이 저장소의 예시는 모두 테스트 문구로 되어 있습니다. 실제 내용을 쓰실 때는 공개 주소에 올리지 말고, 브라우저(로컬 모드)나 연결한 Supabase 방 안에만 두세요.

**Q. 정말 무료인가요?**
네. 이 앱은 서버가 없고, 올리는 곳(Netlify·Cloudflare·GitHub Pages)과 Supabase 모두 무료 플랜으로 충분합니다. 카드 등록도 필요 없습니다. 무료 한도를 넘겨 자동 결제되는 일은 없습니다.

**Q. 인터넷이 없을 때는?**
로컬 모드로 그대로 동작합니다. 다만 그때 쓴 내용은 그 브라우저에만 남습니다.

**Q. 휴대폰과 PC를 같이 쓰고 싶어요.**
3번 Supabase 연결을 하면 됩니다. 같은 방 키를 쓰면 같은 대화를 봅니다.

**Q. 데이터가 사라졌어요.**
- ⚙️ 설정의 URL·키가 비어 있으면 로컬 모드로 열린 것입니다(그 기기에만 저장).
- Supabase 무료 프로젝트가 7일 미사용으로 멈췄는지 대시보드에서 확인하세요. Resume하면 그대로 돌아옵니다.
- 브라우저 방문 기록/사이트 데이터를 지우면 로컬 모드 데이터는 사라집니다. 중요한 내용은 메모 탭이나 Supabase에 두세요.

**Q. 백업은?**
Supabase 대시보드 → Database → Backups(유료 기능) 대신, Table Editor에서 CSV로 내려받을 수 있습니다.

**Q. AI가 답을 안 해요.**
- 그 AI에 4-4 지시문을 넣었는지, 방 키가 앱과 같은지 확인하세요.
- AI가 실시간 구독을 못 하는 환경이면 30초 폴링으로 바꿔 주세요.

---

## 8. 고치고 싶을 때

| 하고 싶은 것 | 고칠 파일 |
|---|---|
| 제목·부제·기본 방 키·기본 회의실 | `config.js` |
| 비서 이름·아이콘·담당·응답 주기 | `seed.js`의 `DOJO_AGENTS` |
| 예시 대화·작업·메모 | `seed.js`의 `DOJO_SEED` (로컬 데이터 초기화 후 반영) |
| 색·글꼴·여백 | `styles.css` 맨 위 `:root` 값 |
| 표 구조·권한 | `supabase-schema.sql` |

## 파일 구성

```
dojo-ai-room/
├─ index.html            화면 뼈대
├─ styles.css            디자인 (크림·브라운 톤, 모바일 우선)
├─ app.js                탭·대화·작업·메모·설정 동작
├─ store.js              저장소 (로컬 ↔ Supabase 전환)
├─ seed.js               비서 4인 정의 + 예시 데이터
├─ config.js             제목·방 키·Supabase 키
├─ supabase-schema.sql   Supabase 표·권한·실시간 설정
├─ manifest.webmanifest  홈 화면 추가용
├─ icon.svg              앱 아이콘
└─ README.md             이 문서
```
