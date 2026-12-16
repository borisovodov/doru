---
source-hash: 06873577631b
---

# 테마

인터페이스는 앱 수준에서 적용되는 CSS 사용자 지정 속성으로 스타일링됩니다——테마가 프로젝트별로 적용되는 일은 없습니다. **설정 → 테마**에서 테마를 선택하거나 `settings.json`에서 `"theme"`을 설정합니다([설정 파일](configuration.md) 참조). 다크 또는 라이트를 정하는 것은 운영 체제 외관뿐입니다. 테마 파일 하나가 두 팔레트를 모두 담고 있으며, OS 외관이 바뀌면 Dóru도 즉시 전환됩니다.

## 내장 테마

번들 테마 각각에는 다크와 라이트 팔레트가 있습니다:

| 테마 id | 표시 이름 |
| --- | --- |
| `doru` | Dóru(기본값) |
| `one-dark` | One Dark |
| `github` | GitHub |
| `solarized` | Solarized |
| `gruvbox` | Gruvbox |
| `catppuccin` | Catppuccin |
| `ayu` | Ayu |
| `rose-pine` | Rosé Pine |
| `everforest` | Everforest |

기본 Dóru 팔레트는 앱 아이콘을 따릅니다: 깊은 포레스트 그린과 따뜻한 종이 색조입니다. 다크 팔레트는 검은색에 가까운 녹색빛 캔버스에서 더 밝은 크롬과 팝오버로 표면을 겹칩니다. 라이트 팔레트는 따뜻한 종이와 크림색을 사용합니다.

## 사용자 테마

앱 데이터 디렉터리 안의 `themes` 폴더(`settings.json`과 같은 위치입니다. 설정의 **테마 폴더 열기**로 열 수 있습니다)에 `<id>.json` 파일을 넣습니다. 그런 다음 **설정 → 테마**에서 선택하거나 `settings.json`에 `"theme": "<id>"`라고 씁니다. 번들 테마와 같은 id를 가진 사용자 테마는 번들 테마를 덮어씁니다.

테마 파일은 감시됩니다. 파일을 추가, 편집, 삭제하면 앱을 다시 시작하지 않고 적용되며 설정의 테마 목록도 새로 고쳐집니다. 형식이 잘못되었거나 스키마와 일치하지 않는 파일은 건너뛰고 목록에서 숨기며, 경고가 로그에 기록됩니다.

테마 파일은 일반 JSON입니다(주석 없음):

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

파일 이름(`.json` 제외)이 테마 id입니다. `name`은 표시 이름이며 없으면 id로 대체됩니다. `dark`와 `light`는 팔레트 키를 임의의 CSS 값에 매핑하는 객체입니다. 모든 키가 `--doru-<key>` 사용자 지정 속성이 됩니다. 생략한 키는 기본값을 유지합니다. `$schema` 줄을 추가하면 JSON Schema를 이해하는 편집기에서 자동 완성과 유효성 검사를 받을 수 있습니다. 번들 테마는 읽기 전용이며 앱 리소스 안에 있습니다.

## 팔레트 변수

| 변수 | 의미 |
| --- | --- |
| `bg-canvas` | 편집기 배경과 탭 스트립 |
| `bg-chrome` | 활동 표시줄, 사이드바, 플로팅 패널 표면 |
| `bg-chrome-active` | 활성 탭과 활성 크롬 표면 |
| `bg-raised` | 카드, 칩, 채팅 입력란 |
| `bg-popover` | 메뉴와 선택기 |
| `bg-input` | 버튼, 입력란, 선택 상자 |
| `fg` | 기본 텍스트 |
| `fg-muted` | 흐린 텍스트 |
| `fg-faint` | 희미한 텍스트 |
| `border` | 가는 테두리 |
| `border-strong` | 더 강한 테두리 |
| `accent` | 강조 색(포레스트/세이지 그린) |
| `accent-hover` | 호버된 강조 색 |
| `accent-active` | 눌린 강조 색 |
| `on-accent` | 강조 배경 위의 텍스트 |
| `accent-alpha` | 반투명 강조 색(칩, 채팅 말풍선) |
| `overlay-hover` | 호버 오버레이 |
| `overlay-pressed` | 눌림 오버레이 |
| `success` | 성공 상태 색 |
| `warning` | 경고 상태 색 |
| `danger` | 위험 상태 색 |
| `info` | 정보 상태 색 |
| `ring` | 0.5px 입체 테두리(box-shadow 값) |

같은 키 이름으로 기본값이 있는 다른 `--doru-*` 토큰도 덮어쓸 수 있습니다: 지오메트리(`radius-sm` / `radius-md` / `radius-lg` = 4 / 6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px, `panel-radius` = 8 px), 간격 토큰, `focus`(기본값은 `accent`), 가계도 선 색상 `line-paternal`과 `line-maternal`.
