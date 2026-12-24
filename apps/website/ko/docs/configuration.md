---
source-hash: 58829220a2c5
---

# 설정 파일

## 데이터 디렉터리

Dóru는 전역 파일을 앱의 데이터 디렉터리에 저장합니다:

| 플랫폼 | 경로 |
| --- | --- |
| macOS | `~/Library/Application Support/Doru` |
| Linux | `~/.config/Doru` |
| Windows | `%APPDATA%\Doru` |
| Linux (Flatpak) | `~/.var/app/org.doru.doru/config/Doru` |

`DORU_USER_DATA`를 설정하면 다른 데이터 디렉터리를 사용합니다. 분리된 프로필과 테스트에 유용합니다.

디렉터리에는 `settings.json`, `secrets.json`, `themes/`, `models/`, `sessions/`, `recent.json`, `session.json`, 그리고 로그가 들어 있습니다. 각 파일의 내용과 복사해야 할 것은 [데이터, 개인정보 보호, 백업](data-backups.md)을 참조하세요.

## settings.json

`settings.json`은 첫 실행 시 `$schema` 참조만으로 만들어집니다. 기본값은 앱 안에 있고 파일에는 명시적인 재정의만 기록되므로 새 기본값은 앱 업데이트와 함께 제공됩니다. 설정에서 변경한 내용은 여기에 기록되며, 직접 편집한 내용은 앱 실행 중 실시간으로 반영됩니다.

파일은 JSONC입니다——주석과 끝의 쉼표가 허용됩니다——그리고 `https://doru.family/settings.json`의 공개 스키마가 JSON Schema를 지원하는 편집기에서 자동 완성을 제공합니다. 파일은 엄격하게 검증됩니다. 구문 분석이 되지 않거나 알 수 없는 키가 있으면 빈 템플릿으로 대체되고 경고가 로그에 기록됩니다.

| 필드 | 유형 | 의미 |
| --- | --- | --- |
| `$schema` | string | 공개 스키마에 대한 참조. |
| `theme` | string | 테마 id(`.json`을 뺀 파일 이름). 기본값은 `doru`. |
| `ai.provider` | string | 활성 제공자 id: `doru`, `ollama`, `lmstudio`, `custom`, `acp`. 기본값은 `doru`이며 알 수 없는 id는 `doru`로 대체됩니다. |
| `ai.providers.<id>.baseUrl` | string | 해당 제공자의 API 기본 URL. 생략하면 프리셋 기본값을 사용합니다. `acp`에서는 무시됩니다. |
| `ai.providers.<id>.model` | string | 해당 제공자의 모델 이름. 생략하면 프리셋 기본값을 사용합니다. `acp`에서는 무시됩니다. |
| `ai.providers.<id>.reasoning` | string | 추론 수준: `none`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. 생략하면 제공자 기본값을 사용합니다. `acp`에서는 무시됩니다. |
| `ai.providers.<id>.command` | string | `acp` 전용: 실행할 에이전트 실행 파일. |
| `ai.providers.<id>.args` | string[] | `acp` 전용: 에이전트 명령의 인수. |

각 제공자는 `ai.providers` 아래에 자체 항목을 유지합니다. 활성 제공자의 항목만 사용되며 다른 항목은 다시 전환할 때 복원됩니다. `baseUrl`이나 `model`에 빈 문자열을 쓰지 마세요——키를 생략하면 기본 프리셋으로 대체됩니다. 명시적인 빈 값은 유지되며 제공자가 구성되지 않은 상태로 남습니다.

예:

```jsonc
{
  "$schema": "https://doru.family/settings.json",
  "theme": "doru",
  "ai": {
    "provider": "doru",
    "providers": {
      "ollama": { "model": "llama3.2" },
      "custom": { "baseUrl": "https://example.com/v1", "model": "my-model", "reasoning": "medium" },
      "acp": { "command": "my-acp-agent", "args": ["--stdio"] }
    }
  }
}
```

## secrets.json

API 키는 데이터 디렉터리의 `secrets.json`에 모드 `0600`으로 따로 저장됩니다:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

파일은 일반 JSON이며 암호화되거나 OS 키체인에 저장되지 않습니다. 키는 제공자 id를 키로 하며 `settings.json`에 쓰이지 않고 저장 후 앱에서 다시 표시되지 않습니다. 마지막 키를 지우면 파일이 삭제됩니다.

## 로그와 환경 변수

앱은 진단 정보를 데이터 디렉터리의 `doru.log`에 추가합니다. 파일은 5MB에서 순환하며 이전 파일은 `doru.old.log`로 유지됩니다. 기본 상세 수준은 `warn`입니다(개발 빌드는 `debug`로 기록). 재정의하려면 `DORU_LOG_LEVEL=trace|debug|info|warn|error`를 설정하세요. 설정과 테마의 스키마 검증 경고가 여기에 기록됩니다. 설정의 **로그 파일 열기**는 아직 기록된 내용이 없으면 필요할 때 파일을 만듭니다.

기본 상세 수준에서는 외부 도구(예: 시작하거나 응답하지 않는 ACP 에이전트)의 오류 시 진단 출력의 제한된 끝부분이 로그에 포함됩니다. `DORU_LOG_LEVEL=debug`를 설정하면 ACP 에이전트의 stderr 전체 스트림이 줄 단위로 추가 기록됩니다. MCP 서버는 별도의 Node 프로세스로 실행됩니다. 이를 실행한 클라이언트는 표준 오류에서 진단을 읽고, 채팅에서 ACP 에이전트를 통해 시작된 도우미는 경고와 오류를 `doru.log`에도 추가합니다(`DORU_LOG_FILE` 사용). 로그에는 파일 경로와 도구 출력이 포함될 수 있으므로 공유하기 전에 검토하세요.
