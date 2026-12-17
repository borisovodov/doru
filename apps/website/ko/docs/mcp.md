---
source-hash: 6de3c8772b39
---

# MCP 서버와 외부 에이전트

모든 MCP 클라이언트——Claude Desktop, Cursor, 코딩 에이전트——가 가계도를 읽고 편집할 수 있습니다. 같은 Electron 실행 파일이 stdio를 통한 헤드리스 MCP 서버로 실행됩니다.

## 서버 시작

`--mcp-server`와 프로젝트의 절대 경로를 붙여 Dóru를 실행합니다:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

그 경로에 새 빈 프로젝트를 만들려는 경우가 아니면 경로가 이미 존재해야 합니다. `doru`가 반드시 `PATH`에 있지는 않으므로 설치된 실행 파일의 전체 경로를 사용하세요:

| 플랫폼 | 명령 |
| --- | --- |
| macOS | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage) | `~/Applications/Doru.AppImage --mcp-server /path/family.doru` |
| Linux (Flatpak) | `flatpak run org.doru.doru --mcp-server /path/family.doru` |
| Windows (Scoop) | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

서버는 **헤드리스이며 상태를 저장하지 않습니다**. 창도, Dock 아이콘도, 채팅 세션도 없습니다. `.doru` 파일을 직접 열고 stdio로 JSON-RPC를 말하며 클라이언트가 연결을 끊으면 종료됩니다. 정상 종료 시 제거되는 임시 사용자 데이터 프로필을 사용하므로(`DORU_USER_DATA`가 설정된 경우 제외) 실행 중인 GUI 프로필과 충돌하지 않습니다. 표준 출력은 프로토콜을 전달하고 로그는 표준 오류로 갑니다. 클라이언트가 서버를 시작할 수 없으면 터미널에서 명령을 실행해 오류를 확인하세요.

## 클라이언트 구성

MCP 클라이언트를 실행 파일과 프로젝트 경로로 지정합니다:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

Linux와 Windows에서는 `"command"`에 위 표의 알맞은 명령을 사용하세요. stdio 전송만 지원되며 서버는 리소스나 프롬프트를 노출하지 않습니다.

## 도구

서버는 앱 내 채팅과 같은 도구를 노출합니다:

| 도구 | 하는 일 |
| --- | --- |
| `tree_query` | 이름, 성별, 사실, 날짜로 인물 검색. 페이지 나누기 지원. 간결한 요약 반환 |
| `tree_get` | 이름, 사실, 가족을 포함한 인물 하나 읽기 |
| `tree_stats` | 인물 및 가족 수 반환 |
| `person_add` | 이름과 성별이 있는 독립 인물 추가 |
| `person_update` | 성별 변경, 이름 편집·추가·삭제 |
| `tree_add_relative`| 자녀, 배우자, 부모, 형제자매 생성 또는 연결. 여러 가족이 있으면 가족 선택 |
| `family_get` | 배우자, 자녀, 관계, 사실을 포함한 가족 하나 읽기 |
| `family_update` | 배우자나 자녀 제거, 또는 자녀의 관계 유형 변경 |
| `fact_add` | 인물 또는 가족에 인생 사건이나 속성 추가. 친화적인 날짜 텍스트 허용 |
| `fact_update` | 기존 사실 편집. 생략한 필드는 값을 유지 |
| `fact_delete` | 인물 또는 가족에서 사실 삭제 |

도구 이름은 UI 언어와 관계없이 영어로 유지됩니다. 도구 인수는 실행 전에 검증되며, 많은 도구가 이전 `tree_query`, `tree_get`, `family_get` 결과의 정확한 id를 요구합니다. 대상은 인물, 이름, 가족, 사실로 제한됩니다. 메모, 출처, 인용, 미디어, 장소, 주소, 저장소, 작업은 MCP 도구로 편집할 수 없습니다.

## 동시성, 라이브 리로드, 실행 취소

임의의 수의 클라이언트가 열려 있는 Dóru 창과 함께 같은 파일을 동시에 가리킬 수 있습니다. SQLite가 작성자를 직렬화하므로 다른 작성자가 바쁜 동안 쓰기는 잠시(최대 5초) 기다리다가 그보다 오래 파일이 바쁘면 실패합니다. 열려 있는 Dóru 창은 프로젝트 파일을 감시하고 외부 클라이언트가 쓰면 가계도를 다시 로드합니다.

각 도우미 프로세스는 자체 메모리 내 실행 취소 기록을 가지므로 외부 MCP 클라이언트나 ACP 에이전트를 통한 편집은 데스크톱 창의 실행 취소/다시 실행으로 **복원되지 않습니다**. 열려 있는 창에는 라이브 리로드를 통해 표시됩니다. 채팅 대화 기록은 외부 클라이언트에 의해 업데이트되지 않습니다.

## ACP 에이전트

**설정 → AI 제공자**에서 구성한 ACP 에이전트는 같은 메커니즘을 사용합니다. Dóru는 이 `--mcp-server` 도우미를 시작해 에이전트에 전달하므로 에이전트는 MCP를 통해 전체 도구 집합을 사용할 수 있습니다. ACP 구성은 [AI 제공자와 모델](ai-providers.md)을 참조하세요.
