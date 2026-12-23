# SubCompound — Subscription Waste & 5-Year Compound Cost Calculator

> 10만 원 AI 챌린지 — 무료 영어권 검색·커뮤니티 유입용 마이크로 웹툴 **3호**
> "내가 매달 내는 구독료를 해지하고 S&P 500(연 7% 가정)에 넣었으면 5년/10년/20년 뒤 얼마였을까?"를 5초 만에 보여주는 바이럴 계산기.
> 지출 0원 · 서버 없음 · 100% 브라우저 로컬 실행 · 본업과 무관한 개인 금융 계산 도구.

배포 예정 주소(신규 저장소 `jisu1989/sub-compound-calc` 기준): **https://jisu1989.github.io/sub-compound-calc/**
(이 폴더는 로컬 완성본이며, 저장소 생성·Pages 배포는 지수님 측 별도 브라우저 업로드로 진행한다.)

---

## 1. 파일 구성

| 파일 | 역할 |
|---|---|
| `index.html` | 앱 전체(마크업 + 인라인 CSS + SEO 메타/OG/Twitter/JSON-LD `WebApplication`+`FAQPage`). `calc-core.js`, `app.js`를 불러온다. |
| `calc-core.js` | 순수 계산 로직(금액 파싱·검증, 월/연 합계, 월 적립 복리 미래가치, 5/10/20년 비교, 20년 곡선, 감성 환산, 포맷, URL 해시 파싱/생성, 공유 텍스트). 브라우저 `window.SubCompoundCalc` / Node·QuickJS `module.exports` 겸용. |
| `app.js` | 상태 관리, 프리셋 칩·목록 편집, 슬라이더·기간 선택, 손수 만든 SVG 막대·성장 곡선 차트, 복사(clipboard API → `execCommand` fallback), URL 해시 동기화·딥링크. |
| `og-image.png` | Open Graph / Twitter 공유 이미지 1200×630 (`tests/og-source.html`을 렌더해 생성). |
| `robots.txt` | 전체 크롤링 허용 + 사이트맵 위치. |
| `sitemap.xml` | 단일 URL 사이트맵 (`lastmod 2026-12-23`). |
| `.nojekyll` | GitHub Pages의 Jekyll 처리 생략. |
| `tests/test_calc.py` | `calc-core.js` 단위 테스트 217건 (QuickJS로 실제 JS 실행, `app.js` 문법 파싱 포함). |
| `tests/test_ui.py` | Playwright Chromium E2E 190건 (기본값·칩·추가/삭제/편집·슬라이더·기간·차트·복사·해시·딥링크·모바일 넘침·콘솔 오류 0·외부 요청 0·본업 관련 키워드/과장 표현 0). |
| `tests/make_og_image.py`, `tests/og-source.html` | OG 이미지 재생성 스크립트·원본. |
| `tests/screenshots/` | 대표 스크린샷 `desktop.png`(1280) · `mobile.png`(390, 2x). |

> `tests/` 폴더는 GitHub Pages로 그대로 올라가도 동작과 무관하지만, 검색 노출을 정리하려면 배포 시 빼도 된다.

---

## 2. 기능

### 입력
- **프리셋 칩 8종** — Streaming $15 · Music $11 · AI Tool $20 · Cloud $10 · Gym $40 · Delivery Pass $10 · Gaming $15 · News $12. 클릭하면 목록에 추가/제거(토글), 활성 칩은 골드 테두리+체크로 표시.
- **자유 입력** — 구독 이름(선택, 최대 40자, 비우면 `Subscription`)과 월 금액($)을 입력해 추가. 잘못된 값은 인라인 오류로 안내(0 이하, $10,000 초과, 최대 25개).
- **목록 편집** — 각 행에서 이름·월 금액을 바로 수정하거나 `×`로 삭제. 프리셋 이름·금액과 일치하면 해당 칩이 자동으로 활성/비활성 동기화된다.
- **연평균 수익률 슬라이더** — 기본 **7%**, 범위 **0%~12%**(0.1% 단위). 옆에 큰 수치 표시, 아래에 `7% is an assumption, not a guarantee.` 면책 문구 항상 노출.
- **기간 선택** — **1 / 5 / 10 / 20년** 세그먼트 버튼. 결과의 5/10/20년 마일스톤 카드를 눌러도 같은 기간이 선택된다.

### 출력(모든 입력에서 실시간)
- **상단 스탯** — 월 총액 · 연간 합계 · 선택 기간 단순 누적 지출(예: `10-year spend`).
- **히어로 결과** — "If you invested it instead at 7% a year → **$7,789 in 10 years**" + `You put in $5,400` / `Compound growth +$2,389` 배지.
- **10년 감성 환산 1줄** — 10년 기회비용을 `round-trip flights ($500 each)`와 `months of basic living costs ($3,000/mo)`로 환산해 문장으로 표시. 예: 기본값 `about 16 round-trip flights ($500 each) — or 2.6 months of basic living costs ($3,000/mo).`
- **5 / 10 / 20년 마일스톤 카드 3개** — 각 기간의 복리 기회비용과 원금(`put in $…`). 현재 선택 기간 카드가 골드로 강조되고, 클릭하면 그 기간으로 전환.
- **막대 차트(SVG)** — 5·10·20년 비교. 원금(블루) 위에 성장분(골드)을 쌓은 스택 막대, 상단 금액 라벨, 선택 기간 강조.
- **성장 곡선(SVG)** — 0~20년의 `Invested value`(민트 실선+그라데이션 영역)와 `You put in`(블루 점선) 2개 선, 5·10·20년 포인트, 선택 기간 세로선·도트·금액 말풍선.
- 두 차트 모두 외부 라이브러리·CDN 없이 `app.js`가 컨테이너 폭을 측정해 직접 SVG를 생성한다(리사이즈 시 자동 재렌더).
- **공유 카드** — 결과 요약 텍스트 미리보기 + **Copy result**(결과 텍스트 복사) + **Copy link**(해시 포함 URL 복사) 버튼, `aria-live` 상태 메시지(4초 후 지움).
- **URL 해시 상태 공유** — 상태가 바뀔 때마다 `history.replaceState`로 `#s=15,20,10&y=10&r=7` 형태를 유지. 이 링크를 열면 같은 구독 스택·기간·수익률이 복원된다. 페이지 로드 중 해시가 바뀌어도(`hashchange`) 즉시 반영.

### 해시 규격
```
#s=15,20,10&y=10&r=7
```
- `s` — 월 금액 목록(쉼표 구분, 최대 25개, $0.01~$10,000). 이름은 금액에 맞는 프리셋 이름(`15→Streaming`, `20→AI Tool`, `10→Cloud`, `11→Music`, `40→Gym`, `12→News`)으로 자동 추론. 정확히 일치하는 게 없으면 `Subscription`.
- `y` — 기간 `1|5|10|20` (그 외 값은 10).
- `r` — 연평균 수익률 `0~12` (범위 밖은 0/12로 클램프, 소수 1자리).
- `n` — (선택) 자동 추론 이름과 다른 이름이 하나라도 있을 때만 붙는다. `~`로 구분한 URL 인코딩 이름 목록.
  예: `#s=15,20,10,15.99&y=10&r=7&n=Streaming~AI%20Tool~Cloud~Netflix`
- `#s=`(빈 값)은 "구독 0개" 상태로 복원. `#s=abc`처럼 유효한 금액이 하나도 없는 깨진 해시는 기본값으로 되돌린다.

### 하단 CTA (기존 라이브 상품 직결 · UTM 포함)
- **All-in-One Money Shield Bundle ($15)** → `https://jisuoh.gumroad.com/l/money-shield-bundle?utm_source=sub-compound-calc&utm_medium=referral&utm_campaign=free_tool_3`
- **2027 Reset Full Bundle ($19)** → `https://jisuoh.gumroad.com/l/2027-reset-full-bundle?utm_source=sub-compound-calc&utm_medium=referral&utm_campaign=free_tool_3`
- **ProTech Bio Hub** → `https://jisu1989.github.io/sub-shield-kit/hub.html`
- 모든 CTA는 새 탭(`target="_blank" rel="noopener"`). 계산기 자체는 어디로도 자동 이동시키지 않으며, "내가 만든 유료 템플릿"임을 문구로 밝힌다.

### 디자인·접근성
- 다크 네이비 `#070F1C` + 골드 `#E9B44C` + 민트 `#5EEAD4`/블루 `#60A5FA`, 모바일 퍼스트(390px 기준 1열, 980px 이상에서 입력 430px + 결과 1fr 2열).
- 모든 입력에 보이는 라벨 또는 `aria-label`, 칩·기간·마일스톤 버튼 `aria-pressed`, 차트 컨테이너 `role="img"`+동적 `aria-label`, 복사 상태 `role="status" aria-live="polite"`, 키보드 포커스 링.
- 외부 폰트·이미지·스크립트·API 호출 없음. 아이콘은 문서 내 인라인 SVG 심볼.

### 개인정보
- 외부 스크립트·폰트·이미지·API 호출 **0건**(E2E에서 외부 네트워크 요청 0건 검증).
- `localStorage`·쿠키·분석 스크립트를 쓰지 않는다. 구독 목록은 현재 페이지의 **URL 해시에만** 담기며 서버로 전송되지 않는다. 새로고침하면 해시가 없을 때 기본 예시 스택으로 돌아간다.

---

## 3. 계산 규칙과 한계 (정직하게)

- **공식**: 매월 **말일**에 월 총액 `P`를 적립하고, 연 수익률 `r`(소수)을 월 복리(월 이율 `r/12`)로 계산한다.
  ```
  FV = P × ((1 + r/12)^(12t) − 1) ÷ (r/12)      (r > 0)
  FV = P × 12 × t                                (r = 0)
  ```
  여기서 `t`는 연 수. 월별 적립 루프(200건 무작위)와 교차 검증해 오차 $0.02 이내를 단위 테스트로 확인했다.
- **반올림**: 모든 금액은 센트 단위 사사오입. 표시는 금액이 정수 달러면 소수점 없이, 아니면 소수 둘째 자리까지(`formatMoney`). 히어로 미래가치·성장분·마일스톤 카드·차트 라벨은 정수 달러 반올림(`formatMoney0`).
- **포함하지 않는 것**: 세금, 펀드 수수료, 인플레이션, 구독료 인상, 소득 증가, 적립 시점 변동. 한 번 정한 수익률이 매년 일정하다고 가정하는 단순 모델이다.
- **감성 환산 기준**: 왕복 항공권 1장 **$500**, 기본 생활비 1개월 **$3,000**이라는 설명용 기준값으로 나눈 값이다(항공권은 `Math.round`, 개월은 소수 1자리 반올림). 실제 가격·개인 지출과 다를 수 있다.
- **수익률 기본값 7%**: 가정치일 뿐이며 수익을 보장하지 않는다. 슬라이더로 0%~12%를 조절할 수 있다. FAQ에 "장기 S&P 500이 물가 반영 전 연 약 10%(물가 반영 후 약 7%) 수준의 평균 수익률을 보여 왔다는 일반적 인용이 있으나 과거 성과가 미래를 예측하지는 않는다"고 명시했다.
- **면책**: 교육·참고용 추정이며 재무·세무·투자 자문이 아니다. 페이지 하단과 슬라이더 아래에 항상 표시된다.
- **브라우저 검증 범위**: Playwright headless Chromium(데스크톱 1280·태블릿 800·모바일 390)에서만 검증했다. **실제 iOS Safari·Android Chrome·Firefox의 렌더링과 클립보드 동작은 미검증**이다. 클립보드 API가 없거나 거부되면 `textarea` + `execCommand('copy')`로 폴백하고, 실패 시 수동 복사 안내 문구를 띄운다.
- **접근성**: 스크린리더 실기기 검증은 하지 않았다.

---

## 4. GitHub Pages 배포 절차 (아직 실행하지 않음 — 별도 브라우저 업로드로 진행)

기존 `jisu1989/sub-shield-kit` 레포는 건드리지 않고 **새 저장소**를 만든다.

### 방법 A — gh CLI (참고용 명령)
```bash
cd documents/challenge-100k/free-tools/sub-compound-calc

# tests/ 제외가 필요하면 .gitignore에 `tests/`를 먼저 추가한다.
git init -b main
git add .
git commit -m "feat: Subscription Waste & 5-Year Compound Cost Calculator (GitHub Pages ready)"

gh repo create jisu1989/sub-compound-calc --public --source=. --remote=origin --push

# GitHub Pages 활성화 (main / root)
gh api -X POST repos/jisu1989/sub-compound-calc/pages \
  -f "source[branch]=main" -f "source[path]=/"
```
1~2분 뒤 **https://jisu1989.github.io/sub-compound-calc/** 가 열린다.

### 방법 B — 웹 UI
1. GitHub → New repository → 이름 `sub-compound-calc`, Public 생성.
2. 이 폴더의 파일(`tests/` 포함 여부는 선택)을 업로드.
3. Settings → Pages → Build and deployment → Source: **Deploy from a branch** → Branch: `main` / **/ (root)** → Save.

### 배포 후 확인
- https://jisu1989.github.io/sub-compound-calc/ 열림, 기본값 `#s=15,20,10&y=10&r=7`으로 표시·차트·복사 동작.
- `/robots.txt`, `/sitemap.xml`, `/og-image.png` 200 응답, OG 디버거(Facebook·X)에서 1200×630 미리보기 확인.
- Google Search Console → URL 검사 → 색인 요청(선택).
- **저장소 이름을 다르게 쓰면** 아래 URL을 일괄 치환:
  `index.html`의 `canonical` · `og:url` · `og:image` · `twitter:image` · JSON-LD `@id`/`url` · `calc-core.js`의 `SITE_URL`(공유 텍스트·링크 복사) · `sitemap.xml` · `robots.txt` · `README.md`.

### 배포 후 다른 채널과 연결(선택, 추후 별도 작업)
- `sub-shield-kit/en.html`의 무료 계산기 섹션과 `hub.html`의 무료 웹툴 목록에 아래 링크를 추가하면 서로 유입을 주고받는다.
  ```html
  <a href="https://jisu1989.github.io/sub-compound-calc/?utm_source=sub-shield-kit&amp;utm_medium=referral&amp;utm_campaign=free-tools">Subscription Waste &amp; Compound Cost Calculator →</a>
  ```
- 이 페이지의 CTA는 이미 `sub-shield-kit/hub.html`·Gumroad 번들 2종으로 연결되어 있다(UTM `utm_source=sub-compound-calc&utm_medium=referral&utm_campaign=free_tool_3`).

---

## 5. 테스트 실행

```bash
cd documents/challenge-100k/free-tools/sub-compound-calc

# 1) 계산 로직 단위 테스트 (QuickJS)
pip install quickjs
python3 tests/test_calc.py
# → [calc-core.js 단위 테스트] PASS 217 / FAIL 0

# 2) 브라우저 E2E (Playwright Chromium)
pip install playwright pillow
python3 -m playwright install chromium
python3 tests/test_ui.py
# → [UI E2E 테스트] PASS 190 / FAIL 0
#   tests/screenshots/ 에 desktop.png, mobile.png 생성
#   (공유 라이브러리가 없는 환경: LD_LIBRARY_PATH=/workspace/.pw-libs/root/usr/lib/x86_64-linux-gnu python3 tests/test_ui.py)

# 3) OG 이미지 재생성(디자인 수정 시)
python3 tests/make_og_image.py
```

테스트가 검증하는 것:
- **단위 217건** — 프리셋 8종 금액 정확 일치, 금액 파싱·클램프·정규화, 월/연 합계, 미래가치 알려진 값 7종·단조성·0% 단순 누적, 월별 루프와 무작위 200건 교차 검증, 5/10/20년 비교, 20년 곡선 21포인트, 감성 환산 문장(복수/단수/0/1장 미만), 표시 포맷($·콤마·소수·k/M 축약·%), 해시 생성/파싱/왕복(무작위 40건)/상한(25개·$10,000·40자·기간·수익률 클램프), 요약·공유 텍스트 전문, `app.js` 문법 파싱.
- **E2E** — SEO 메타·OG·Twitter·JSON-LD(FAQ 문항·답변이 화면과 문자 단위 일치), 기본 상태($45 → $7,789 → 16장/2.6개월), 프리셋 8종 토글(전체 합계 $133), 자유 입력 추가·검증 오류 4종·삭제, 목록 이름/금액 편집과 칩 동기화·blur 정리, 전체 삭제 빈 상태와 새로고침 복원, 슬라이더 0/10/12%, 기간 1/5/10/20년과 마일스톤 카드 클릭, 두 SVG 차트 구조·라벨·강조, 결과/링크 복사(clipboard API + execCommand 폴백), 해시 동기화·딥링크 5종·hashchange, 데스크톱/태블릿/모바일 가로 넘침 0(최대값 25×$9,999 스트레스 포함), 콘솔 오류 0·페이지 예외 0·외부 요청 0, 본업 관련 키워드 0건, 과장·보장 표현 0건(부정 문맥의 `not a guarantee` 및 면책 문구 존재 확인), CTA 3개 URL·UTM 일치.

---

## 6. 수익 연결 요약

| 상품 | 가격 | 링크(UTM 포함) |
|---|---|---|
| All-in-One Money Shield Bundle | $15 | `https://jisuoh.gumroad.com/l/money-shield-bundle?utm_source=sub-compound-calc&utm_medium=referral&utm_campaign=free_tool_3` |
| 2027 Reset Full Bundle | $19 | `https://jisuoh.gumroad.com/l/2027-reset-full-bundle?utm_source=sub-compound-calc&utm_medium=referral&utm_campaign=free_tool_3` |
| ProTech Bio Hub | 무료 | `https://jisu1989.github.io/sub-shield-kit/hub.html` |
