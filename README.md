# 모아플랜 프로토타입 · 외부 링크 배포 (Vercel + Supabase)

참고 사이트(moa-test-three.vercel.app)와 같은 방식으로 `https://○○○.vercel.app` 주소를 만들어요.
**사이트·AI는 Vercel**, **가입·설계도·체크인·사용 기록은 Supabase**에 저장돼요.

```
public/index.html        앱 화면 (규칙 엔진 포함)
api/chat.js              AI 프록시 — API 키는 서버 환경변수에만 있어요
api/config.js            브라우저에 공개해도 되는 설정만 전달
api/health.js            배포 후 연결 점검
api/delete-account.js    "내 데이터 모두 삭제"
supabase/schema.sql      테이블·보안 규칙·팀용 보기
```

---

## 1단계. Supabase 준비 (약 5분)

1. https://supabase.com → **New project** (지역: Northeast Asia (Seoul) 권장)
2. 왼쪽 **SQL Editor** → `supabase/schema.sql` 내용을 통째로 붙여 넣고 **Run**
3. **Authentication → Sign In / Providers → Email**
   - 테스트 기간에는 **Confirm email 끄기** (켜 두면 가입 후 메일 인증을 해야 로그인돼요)
4. **Project Settings → API Keys** 에서 세 값을 복사해 둬요
   - Project URL → `SUPABASE_URL`
   - `anon` `public` 키 → `SUPABASE_ANON_KEY`
   - `service_role` 키 → `SUPABASE_SERVICE_ROLE_KEY` (**절대 공유 금지**, 삭제 기능에만 써요)

## 2단계. Vercel 배포 (약 5분)

### 방법 A — GitHub로 (팀 협업에 좋아요)
1. 이 폴더를 GitHub 저장소로 올려요 (`node_modules` 제외)
2. https://vercel.com/new → 저장소 선택 → Framework Preset **Other** → **Environment Variables**에 아래 값 입력 → **Deploy**

### 방법 B — 명령어로 (가장 빨라요)
```bash
npm i -g vercel
cd moa-deploy
vercel            # 처음 한 번: 로그인 · 프로젝트 만들기 (질문엔 엔터)
# 환경변수는 Vercel 대시보드 > Project > Settings > Environment Variables 에서 넣어도 돼요
vercel --prod     # 공개 주소로 배포
```

### 환경변수 (Vercel > Settings > Environment Variables)

| 이름 | 값 |
|---|---|
| `BAZE_API_KEY` | 받은 baze 키 (`baze_…`) |
| `BAZE_BASE_URL` | `https://api.baze.co/v1/gateway` |
| `BAZE_MODEL` | `claude-opus-5-5` |
| `SUPABASE_URL` | 1단계 Project URL |
| `SUPABASE_ANON_KEY` | 1단계 anon public 키 |
| `SUPABASE_SERVICE_ROLE_KEY` | 1단계 service_role 키 |
| `KAKAO_ENABLED` | (선택) 카카오 로그인 설정 후 `true` |

> 환경변수를 바꾼 뒤에는 **Deployments → Redeploy** 해야 반영돼요.

## 3단계. 확인

1. `https://내주소.vercel.app/api/health` 를 열어요
   - `"ai": {"ok": true …}` → AI 연결 성공
   - `"tools": {"called": true}` → 설계도 조정 도구까지 동작
   - `env` 항목이 모두 `true` 인지 확인
2. Supabase **Authentication → URL Configuration → Site URL** 에 내 Vercel 주소를 넣어요 (비밀번호 재설정·카카오 로그인 복귀용)
3. 사이트에서 가입 → 설계도 받기 → AI 질문까지 해 보고, Supabase **Table Editor → user_state** 에 한 줄 생기면 끝이에요.

## 팀이 데이터 보는 법 (Supabase SQL Editor)

```sql
select * from team.v_funnel;     -- 방문 → 진단 → 가입 → 미리보기 → 받기 → 재방문 (사람 수)
select * from team.v_users;      -- 사용자별 성향·목표·설계도 버전·체크인·질문 수·포인트
select * from team.v_purchases;  -- 받기 클릭·완료·취소 사유 (H3)
select * from team.v_surveys;    -- 이해도·신뢰도·1,000원 지불 의향 (1~5점)
select * from team.v_feedback;   -- 의견 보내기
select * from team.v_events;     -- 이벤트별 집계
```
`team` 보기는 API로 열리지 않아서, 사이트 방문자는 볼 수 없고 대시보드에 로그인한 팀만 볼 수 있어요.

## 알아 둘 점

- **API 키는 브라우저로 나가지 않아요.** 브라우저 → `/api/chat`(Vercel 서버) → baze 순서로 가고, 키는 서버 환경변수에만 있어요. 키를 코드나 GitHub에 넣지 마세요.
- **AI가 실패하면** (키 오류·시간 초과·호출 제한) 규칙 기반 답변으로 대신하고 질문 포인트를 돌려줘요.
- **호출 제한:** 로그인 사용자 시간당 60회, 비로그인(데모) 시간당 20회.
- **데모 버튼**("지민의 설계도 바로 보기")은 서버에 저장하지 않고 그 브라우저에만 남아요.
- **카카오 로그인**은 Supabase → Authentication → Providers → Kakao 에 카카오 개발자 앱 키를 넣고 `KAKAO_ENABLED=true` 로 켜요. 켜기 전에는 "준비 중"으로 안내돼요.
- 숫자 계산과 성향 상한 검사는 항상 브라우저의 규칙 엔진이 해요 (SSAD 4.4 검증 사례 8개 통과).
## 코드 고치기 (개발자용)

화면 코드는 `src/`에 있고, `public/index.html`은 빌드 결과예요.

```bash
cd src
node test.js        # 규칙 엔진 검증 사례 (SSAD 4.4) 확인
python3 build.py    # src/* → public/index.html
```

| 파일 | 내용 |
|---|---|
| `src/engine.js` | 규칙 엔진 (기준값 `RULES` 한 곳) |
| `src/app1~4.js` | 화면·동작 |
| `src/platform_vercel.js` | Supabase 저장·로그인·사용 기록, `/api/chat` AI 호출 |
| `src/style.css` | 디자인 |
