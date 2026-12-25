---
source-hash: b0a5b0c0cfbd
---

# Solución de problemas

## Proyectos y archivos

- **Un proyecto `.doru` de una compilación anterior se niega a abrirse** — antes
  de 1.0 el esquema del proyecto cambia sin migraciones, así que los archivos
  escritos por otra compilación no se entienden. Abre el proyecto en la
  compilación que lo creó, o restaura una copia de seguridad hecha con la
  compilación actual. El motivo se muestra en el diálogo de error y se escribe en
  el registro.
- **Un proyecto no se puede abrir tras un cierre inesperado** — aparta el archivo
  `.doru` dañado y cualquier diario restante (`*.doru-journal`) y restaura una
  copia de seguridad. Abrir el proyecto una vez en Dóru deja que SQLite revierta
  un diario restante inofensivo. Ver
  [Datos, privacidad y copias de seguridad](data-backups.md).
- **Ha desaparecido un proyecto reciente** — una entrada reciente cuyo archivo ya
  no se puede leer se elimina en silencio; cuando falla la apertura desde el
  selector de archivos, se muestra el diálogo de error. Comprueba que el archivo
  sigue existiendo y se puede leer.
- **Un archivo GEDCOM no se abre** — ábrelo desde el gestor de archivos o con un
  enlace `doru://open?path=…`. Solo los archivos `.doru`, `.ged` y `.gdz` se
  abren directamente; las demás extensiones se ignoran.

## Proveedores de IA y chat

- **«El proveedor de IA no está configurado. Abre los ajustes para
  configurarlo.»** — abre Ajustes (icono de engranaje en la barra de actividades)
  y elige un proveedor. Para Dóru AI pulsa **Descargar**; para Ollama o LM Studio
  inicia el servidor local, obtén los modelos y elige uno; para un punto de
  conexión personalizado introduce la URL base (y la clave si hace falta); para
  ACP introduce el comando del agente.
- **Dóru AI no se puede descargar** — comprueba la conexión y el espacio libre en
  disco (el modelo ocupa unos 6 GB). La descarga se reanuda donde se detuvo. En
  un ordenador con menos de 16 GB de RAM el botón Descargar está desactivado. Si
  el archivo completado no supera su comprobación de integridad, vuelve a
  intentar la descarga; usa **Eliminar modelo** para borrar una copia defectuosa.
- **«Dóru AI aún no está descargado»** — descarga el modelo en Ajustes, o elige
  otro proveedor.
- **Falla la conexión con Ollama o LM Studio** — selecciona el preajuste y
  comprueba que el servidor local se está ejecutando en su dirección
  predeterminada (`http://localhost:11434/v1` para Ollama,
  `http://localhost:1234/v1` para LM Studio). Pulsa **Obtener modelos del
  proveedor**; no se necesita clave API.
- **El proveedor rechaza la clave API, el modelo o la dirección** — comprueba la
  clave, el nombre del modelo y la URL base en Ajustes; usa **Probar conexión**
  para comprobar la configuración.
- **Un agente ACP no arranca o no responde** — comprueba el **Comando del
  agente** y los **Argumentos** en Ajustes. El comando debe ser ejecutable, y el
  saludo debe terminar en un minuto. Los errores se muestran en el chat y se
  escriben en el registro.
- **El agente cambió algo que no quería** — deshazlo con `⌘Z` / `Ctrl+Z` para
  los proveedores del chat integrado. Las ediciones de un agente ACP o de un
  cliente MCP externo no se pueden deshacer desde la ventana; ver
  [Servidor MCP y agentes externos](mcp.md).

## Ajustes y temas

- **`settings.json` se restableció** — un error de sintaxis o una clave
  desconocida hace que Dóru reemplace el archivo por la plantilla vacía y
  registre una advertencia. Vuelve a crear tus ajustes; usa el esquema en
  `https://doru.family/settings.json` para la validación. Ver
  [Archivos de configuración](configuration.md).
- **Mi tema desapareció o no se aplica** — comprueba que el archivo es JSON
  simple (sin comentarios), coincide con el esquema del tema y tiene extensión
  `.json`. Los archivos de tema no válidos se omiten y se registran; comprueba el
  registro con **Abrir archivo de registro** en Ajustes. Ver [Temas](themes.md).

## Multimedia

- **Añadir una foto no hace nada** — Dóru solo acepta imágenes JPEG y AVIF desde
  tu ordenador, de hasta 100 MB y 100 megapíxeles; los archivos AVIF animados se
  rechazan. Los archivos no compatibles se registran y se omiten.
- **Añadir multimedia desde un enlace falla** — usa un enlace `http(s)` directo
  a una imagen JPEG o AVIF. Las descargas fallidas y el contenido no compatible
  se rechazan con un error.
- **Falta una foto en la carpeta del proyecto** — los archivos multimedia viven
  en `media/` junto al archivo `.doru`. Restáuralos desde una copia de
  seguridad; un registro multimedia cuyo archivo ya no está muestra un marcador.
- **Deshacer no restauró un archivo de foto eliminado** — deshacer restaura el
  registro de la base de datos, pero una copia local del archivo eliminada no se
  restaura. Restáurala desde una copia de seguridad.

## Registros y cómo informar de un problema

Abre el registro con **Ajustes → Diagnóstico → Abrir archivo de registro**. El registro vive en `doru.log` dentro del directorio de datos de la app, rota a `doru.old.log` a los 5 MB y usa la verbosidad `warn` por defecto; define `DORU_LOG_LEVEL=trace|debug|info|warn|error` para obtener más detalle.

Cuando una herramienta externa falla (por ejemplo, un agente ACP que no arranca o no responde), el registro incluye un fragmento acotado de su salida de diagnóstico incluso en el nivel predeterminado; `DORU_LOG_LEVEL=debug` registra el flujo completo de stderr. El diagnóstico del servidor MCP va a la salida de error estándar para los clientes externos, y el asistente iniciado desde el chat también añade advertencias y errores a `doru.log`. Los registros pueden contener rutas de archivos y salida de herramientas, así que revísalos antes de compartirlos.

Si el problema persiste, infórmalo con los pasos para reproducirlo, la versión
de la app desde **Ajustes → Acerca de** y las líneas relevantes del registro en
[github.com/borisovodov/doru/issues](https://github.com/borisovodov/doru/issues).
