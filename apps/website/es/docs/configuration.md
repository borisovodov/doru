---
source-hash: 58829220a2c5
---

# Archivos de configuración

## Directorio de datos

Dóru guarda sus archivos globales en el directorio de datos de la app:

| Plataforma | Ruta |
| --- | --- |
| macOS | `~/Library/Application Support/Doru` |
| Linux | `~/.config/Doru` |
| Windows | `%APPDATA%\Doru` |
| Linux (Flatpak) | `~/.var/app/org.doru.doru/config/Doru` |

Define `DORU_USER_DATA` para usar otro directorio de datos. Es útil para perfiles aislados y pruebas.

El directorio contiene `settings.json`, `secrets.json`, `themes/`, `models/`,
`sessions/`, `recent.json`, `session.json` y los registros. Ver
[Datos, privacidad y copias de seguridad](data-backups.md) para saber qué
contiene cada elemento y qué copiar.

## settings.json

`settings.json` se crea en el primer inicio con solo una referencia `$schema`.
Los valores predeterminados viven en la app; el archivo solo registra las
anulaciones explícitas, así que los nuevos valores predeterminados llegan con las
actualizaciones de la app. Los cambios hechos en Ajustes se escriben aquí, y las
ediciones hechas a mano se recogen en vivo mientras la app está en ejecución.

El archivo es JSONC — se permiten comentarios y comas finales — y el esquema
publicado en `https://doru.family/settings.json` ofrece autocompletado en los
editores compatibles con JSON Schema. El archivo se valida estrictamente: si no
se analiza o contiene una clave desconocida, se reemplaza por la plantilla vacía
y se escribe una advertencia en el registro.

| Campo | Tipo | Significado |
| --- | --- | --- |
| `$schema` | string | Referencia al esquema publicado. |
| `theme` | string | Id del tema (el nombre del archivo sin `.json`). Por defecto `doru`. |
| `ai.provider` | string | Id del proveedor activo: `doru`, `ollama`, `lmstudio`, `custom` o `acp`. Por defecto `doru`; los ids desconocidos recaen en `doru`. |
| `ai.providers.<id>.baseUrl` | string | URL base de la API para ese proveedor. Omítelo para usar el valor predeterminado del preajuste; se ignora para `acp`. |
| `ai.providers.<id>.model` | string | Nombre del modelo para ese proveedor. Omítelo para usar el valor predeterminado del preajuste; se ignora para `acp`. |
| `ai.providers.<id>.reasoning` | string | Nivel de razonamiento: `none`, `minimal`, `low`, `medium`, `high`, `xhigh` o `max`. Omítelo para el valor predeterminado del proveedor; se ignora para `acp`. |
| `ai.providers.<id>.command` | string | Solo para `acp`: el binario del agente que se lanzará. |
| `ai.providers.<id>.args` | string[] | Solo para `acp`: argumentos del comando del agente. |

Cada proveedor guarda su propia entrada en `ai.providers`; solo se usa la
entrada del proveedor activo, y las demás se restauran cuando vuelves a cambiar.
No escribas cadenas vacías en `baseUrl` o `model` — omite la clave para recurrir
al valor predeterminado del preajuste; un valor vacío explícito se conserva y
deja el proveedor sin configurar.

Ejemplo:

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

Las claves API se guardan por separado en `secrets.json` en el directorio de
datos con el modo `0600`:

```json
{ "apiKeys": { "custom": "sk-…" } }
```

El archivo es JSON simple y no está cifrado ni guardado en el llavero del sistema
operativo. Las claves se indexan por id de proveedor, nunca se escriben en
`settings.json` y la app nunca las vuelve a mostrar tras guardarlas. Eliminar la
última clave elimina el archivo.

## Registros y entorno

La app añade diagnósticos a `doru.log` en el directorio de datos. El archivo rota
a los 5 MB; el archivo anterior se conserva como `doru.old.log`. La verbosidad
predeterminada es `warn` (las compilaciones de desarrollo registran en `debug`);
define `DORU_LOG_LEVEL=trace|debug|info|warn|error` para anularla. Las
advertencias de validación del esquema para los ajustes y los temas se registran
aquí. **Abrir archivo de registro** en Ajustes crea el archivo cuando hace falta
si aún no se ha registrado nada.

En el nivel predeterminado, los errores de herramientas externas (como un agente ACP que no arranca o no responde) incluyen en el registro fragmentos acotados de su salida de diagnóstico. `DORU_LOG_LEVEL=debug` registra además el flujo completo de stderr de los agentes ACP línea por línea. El servidor MCP se ejecuta como un proceso Node independiente: los clientes que lo lanzan leen su diagnóstico de la salida de error estándar, mientras que el asistente iniciado desde el chat mediante un agente ACP también añade sus advertencias y errores a `doru.log` (mediante `DORU_LOG_FILE`). El registro puede contener rutas de archivos y salida de herramientas; revísalo antes de compartirlo.
