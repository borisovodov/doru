---
source-hash: ff90133e8c74
---

# MCP 서버와 외부 에이전트

Claude Desktop, OpenCode, Cursor, 코딩 에이전트 등 모든 MCP 클라이언트가 가계도를 읽고 편집할 수 있습니다. Dóru는 작은 헤드리스 MCP 서버를 일반 Node 진입점으로 제공하며, 클라이언트는 설치된 Dóru 실행 파일을 Node 모드로 실행합니다. 별도 Node.js 설치, 창, Chromium 프로세스가 필요 없습니다.

## 서버 시작

클라이언트에 설치된 실행 파일, 번들에 포함된 `mcp.js` 진입점, 프로젝트의 절대 경로를 지정하고, 실행 파일이 데스크톱 앱을 실행하지 않고 Node로 동작하도록 `ELECTRON_RUN_AS_NODE=1`을 설정하세요:

| 플랫폼 | 실행 파일 | MCP 진입점 |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

프로젝트 경로는 그 위치에 새 빈 프로젝트를 만들려는 경우가 아니면 이미 존재해야 합니다. `doru`가 항상 `PATH`에 있는 것은 아니므로 전체 경로를 사용하세요. AppImage와 Flatpak에서는 설치 또는 업데이트 후 Dóru를 한 번 여세요. 데스크톱 실행 시 현재 자체 포함 MCP 진입점이 표의 사용자 데이터 디렉터리에 복사됩니다.

서버는 **헤드리스이며 상태가 없습니다**: 창, Dock 아이콘, 브라우저 프로필, 채팅 세션이 없습니다. `.doru` 파일을 직접 열고 stdio로 JSON-RPC를 주고받으며 클라이언트가 연결을 끊으면 종료됩니다. 실행 중인 GUI 프로필과 충돌하지 않습니다. 표준 출력은 프로토콜용이고 로그는 표준 오류로 갑니다. 클라이언트가 서버를 시작하지 못하면 터미널에서 명령을 실행해 오류를 확인하세요:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## 클라이언트 구성

기존 `mcpServers` 형식을 쓰는 클라이언트(Claude Desktop, Cursor 등)는 표의 실행 파일과 진입점을 사용하세요:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

OpenCode에서는 `mcp.servers` 아래에 서버를 추가하고 `environment`로 변수를 전달하세요:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

Linux와 Windows에서는 위 표의 해당 실행 파일과 진입점을 사용하세요. Linux Flatpak에서는 `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`를 실행합니다. stdio 전송만 지원하며 서버는 리소스나 프롬프트를 제공하지 않습니다.

## 도구

서버는 앱 내 채팅과 같은 도구를 노출합니다:

| 도구 | 하는 일 |
| --- | --- |
| `query_persons` | 이름, 성별, 사실, 날짜로 인물 검색. 페이지 나누기 지원. 간결한 요약 반환 |
| `get_person` | 이름, 사실, 가족을 포함한 인물 하나 읽기 |
| `get_stats` | 인물 및 가족 수 반환 |
| `add_person` | 이름과 성별이 있는 독립 인물 추가 |
| `update_person` | 성별 변경, 이름 편집·추가·삭제 |
| `add_relative`| 자녀, 배우자, 부모, 형제자매 생성 또는 연결. 여러 가족이 있으면 가족 선택 |
| `get_family` | 배우자, 자녀, 관계, 사실을 포함한 가족 하나 읽기 |
| `update_family` | 배우자나 자녀 제거, 또는 자녀의 관계 유형 변경 |
| `add_fact` | 인물 또는 가족에 인생 사건이나 속성 추가. 친화적인 날짜 텍스트 허용 |
| `update_fact` | 기존 사실 편집. 생략한 필드는 값을 유지 |
| `delete_fact` | 인물 또는 가족에서 사실 삭제 |

도구 이름은 UI 언어와 관계없이 영어로 유지됩니다. 도구 인수는 실행 전에 검증되며, 많은 도구가 이전 `query_persons`, `get_person`, `get_family` 결과의 정확한 id를 요구합니다. 대상은 인물, 이름, 가족, 사실 및 사실에 연결된 장소로 제한됩니다. 메모, 출처, 인용, 미디어, 주소, 저장소, 작업은 MCP 도구로 편집할 수 없습니다.

## 동시성, 라이브 리로드, 실행 취소

임의의 수의 클라이언트가 열려 있는 Dóru 창과 함께 같은 파일을 동시에 가리킬 수 있습니다. SQLite가 작성자를 직렬화하므로 다른 작성자가 바쁜 동안 쓰기는 잠시(최대 5초) 기다리다가 그보다 오래 파일이 바쁘면 실패합니다. 열려 있는 Dóru 창은 프로젝트 파일을 감시하고 외부 클라이언트가 쓰면 가계도를 다시 로드합니다.

각 도우미 프로세스는 자체 메모리 내 실행 취소 기록을 가지므로 외부 MCP 클라이언트나 ACP 에이전트를 통한 편집은 데스크톱 창의 실행 취소/다시 실행으로 **복원되지 않습니다**. 열려 있는 창에는 라이브 리로드를 통해 표시됩니다. 채팅 대화 기록은 외부 클라이언트에 의해 업데이트되지 않습니다.

## ACP 에이전트

**설정 → AI 제공자**에서 구성한 ACP 에이전트도 같은 방식을 사용합니다. Dóru가 이 Node MCP 진입점을 `ELECTRON_RUN_AS_NODE=1`로 실행해 에이전트에 전달하므로 에이전트는 MCP를 통해 전체 도구 집합을 받습니다. ACP 구성은 [AI 제공자와 모델](ai-providers.md)을 참고하세요.
