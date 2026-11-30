# 상세페이지 이미지 에이전트

피그마 상세페이지를 섹션별로 잘라 최적화하고, 어드민 이미지 옵션에 올릴 준비까지 Claude가 해준다.

## 처음 한 번 (설치)

터미널(`Cmd + Space` → "터미널")에 한 줄씩 복붙 → Enter.

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```
끝에 나오는 "Next steps" 2줄도 복붙 실행.

```bash
brew install node imagemagick git && brew install --cask figma
curl -fsSL https://claude.ai/install.sh | bash
curl -fsSL https://releases.aside.com/install.sh | bash
```

터미널 껐다 켜고:

```bash
git clone https://github.com/kyungyoon-ha/detail-image-agent.git ~/detail-image-agent
```

1. **Figma 데스크톱 앱** 열고 로그인 → 아무 파일 열기 → 메뉴 **Plugins → Development → Import plugin from manifest…** → `Cmd + Shift + G` → `~/detail-image-agent/bridge/manifest.json` → 열기
2. **Aside 앱** 열고 어드민 로그인 (주소·계정은 대표에게)
3. `cd ~/detail-image-agent && claude` → Claude 계정 로그인

## 매번

```bash
cd ~/detail-image-agent && claude
```

Claude에게 말하기:

- `시작` → 서버 켜고 Figma 열어줌. Figma에서 **Plugins → Development → Lokalpage bridge** 실행 (창에 `연결됨 · 대기`)
- `"첫날 패키지" 레이어 추출해줘` (또는 Figma에서 프레임 우클릭 → Copy link to selection 한 링크 붙여넣기)
- `개발 어드민 캐녀닝 상품 컨텐츠 이미지에 올려줘` / `운영 어드민 캐녀닝 번역 영어 상세 이미지에 올려줘`
  → Aside가 해당 화면까지 열어두고, Finder에 파일 폴더가 열림. **파일 끌어다 놓기와 저장은 직접.**
- `끝`

결과 파일: `output/<이름>/최적화/`
