---
name: figma-export
description: Figma 상세페이지 프레임(레이어)을 섹션별 JPG로 쪼개 추출하고 최적화해 output/ 폴더로 만든다. "레이어 추출", "섹션 저장", "피그마에서 뽑아줘", "export" 요청 시 사용.
---

# Figma 레이어 → 섹션별 최적화 이미지

전제: `./scripts/start.sh` 실행됨 + Figma 플러그인 `연결됨 · 대기`. 아니면 먼저 그것부터.

## 1. 대상 레이어 찾기

직원이 준 것에 따라:

- **Figma 링크**(`node-id=` 포함) 또는 **노드 ID**(`4401:9913`) → 바로 2번
- **레이어 이름** → 검색:
  ```bash
  node bridge/layers.js "<이름>"          # 현재 페이지
  node bridge/layers.js "<이름>" --all    # 전체 페이지
  ```
  - 1개면 그 `id` 사용. 여러 개면 이름·크기·페이지를 보여주고 고르게 한다.
- **아무것도 없음** / "선택한 거" → `node bridge/layers.js` 의 `selection` 사용. 선택도 없으면 `top` 목록을 보여주고 고르게 한다.

섹션 = 프레임 바로 아래 최상위 레이어. `sections` 값이 0이면 통으로 1장이 된다고 미리 알려준다.

## 2. 추출 + 최적화

```bash
node bridge/sections.js "<링크|노드ID>" "output/<폴더명>"            # 기본 1200px · 품질 82
node bridge/sections.js "<링크|노드ID>" "output/<폴더명>" 1200 90    # 글씨 흐릴 때
node bridge/sections.js "<링크|노드ID>" "output/<폴더명>" --png       # 원본을 무손실 PNG로 (느림, 요청 시만)
```

- `<폴더명>`: 직원이 말한 상품명, 없으면 레이어 이름. 공백·슬래시는 `_`로.
- 같은 폴더로 다시 돌리면 `최적화/`는 새로 만들어진다.

## 3. 확인 + 보고

```bash
open "output/<폴더명>/최적화"
```

직원에게 짧게: 섹션 개수, 파일 목록(이름·크기), 원본 → 최적화 합계 용량과 몇 % 줄었는지. 레이어 이름이 `Frame 12345` 같은 기본 이름이면 "Figma에서 레이어 이름을 바꾸면 파일명도 바뀐다"고 한 줄 덧붙인다.
이어서 어드민에 올릴지 물어본다 → `admin-upload` 스킬.
