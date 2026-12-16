---
source-hash: de86eb2425cb
---

# Datos, privacidad y copias de seguridad

## Qué se queda en tu máquina

Tus datos son un archivo normal — y siguen siendo tuyos. Dóru no tiene cuentas,
ni backend en la nube, ni telemetría, ni analíticas, ni comprobaciones de
actualización. Nada se sube a ninguna parte a menos que *tú* configures un
proveedor de IA remoto o abras contenido de la red:

- **Proveedor de IA.** Los mensajes y los registros del árbol que el asistente
  recupera mediante sus herramientas se envían al proveedor que configures. Los
  proveedores locales (Dóru AI, Ollama, LM Studio) funcionan en tu ordenador;
  Dóru AI descarga su modelo una vez desde Hugging Face cuando pulsas
  **Descargar** y funciona totalmente sin conexión después.
- **Multimedia remota.** Añadir multimedia **Desde un enlace**, o abrir un
  archivo GEDCOM con URL de medios `http(s)`, descarga esas imágenes de la red.
  Las descargas fallidas se quedan como referencias externas con una imagen de
  marcador.
- **Agentes ACP.** Un agente ACP es un programa externo que configuras; su
  propia actividad de red queda fuera del control de Dóru.
- **Archivos de proyecto.** El archivo `.doru` es una base de datos SQLite
  normal y no está cifrado. Las claves API se guardan en `secrets.json` en el
  directorio de datos de la app con el modo `0600`, como JSON simple en lugar de
  en un llavero cifrado. Protege el proyecto y el directorio de datos en
  consecuencia.

## Dónde viven los datos

Un proyecto consta del archivo `.doru` y de una carpeta `media/` opcional junto a
él. El directorio de datos de la app contiene los archivos globales (la tabla de
rutas está en [Archivos de configuración](configuration.md)):

- `settings.json` — anulaciones explícitas de los ajustes.
- `secrets.json` — claves API de los proveedores de IA (modo `0600`).
- `themes/` — tus archivos de tema.
- `models/` — el modelo Dóru AI descargado.
- `sessions/` — sesiones de chat, una carpeta nombrada por hash por proyecto que
  contiene `index.json` y una transcripción `.jsonl` por sesión.
- `recent.json` — proyectos recientes (y marcadores con alcance de seguridad de
  macOS).
- `session.json` — las ventanas de proyectos abiertas restauradas al iniciar.
- `doru.log` y `doru.old.log` — registros.

Un proyecto GEDCOM importado vive en una carpeta temporal hasta que lo guardas
por primera vez; no se puede hacer copia de seguridad como archivo `.doru` antes
de ese guardado. Un proyecto renombrado o movido obtiene una ruta nueva, así que
sus antiguas sesiones de chat dejan de estar asociadas a él y deben guardarse
por separado si las necesitas.

## Copias de seguridad y restauración

Para hacer una copia de seguridad de un proyecto, detén todos los procesos que
puedan escribir en él — ciérralo en Dóru y detén los clientes MCP o agentes ACP
que lo estén usando — y luego copia el archivo `.doru` y la carpeta `media/`
junto a él. Eso es todo. Restaurar es volver a copiar el archivo `.doru` y la
carpeta `media/` con el proyecto cerrado y sin que haya otros escritores en
ejecución.

Como el proyecto es una base de datos SQLite con un diario de reversión, un
cierre inesperado puede dejar un diario junto a él. Abre el proyecto una vez en
Dóru para que SQLite pueda recuperar cualquier diario restante, y luego ciérralo
antes de copiar o restaurar. Si el proyecto no se puede abrir, aparta el archivo
`.doru` dañado y cualquier diario restante antes de restaurar una copia de
seguridad.

Antes de la versión 1.0, el esquema del proyecto cambia sin migraciones: un
archivo `.doru` escrito por otra compilación se rechaza en lugar de actualizarse.
Mantén las copias de seguridad ligadas a la compilación que las creó; lo mismo
ocurre con la importación GEDCOM, que asigna los datos al modelo actual y puede
descartar campos que el modelo no representa.

## Sincronizar entre máquinas

Dóru no tiene un motor de sincronización integrado — los proyectos son archivos
normales, y mantenerlos sincronizados es cosa tuya: iCloud Drive, Dropbox, rclone,
rsync, un lápiz USB, lo que prefieras.

Una advertencia: el archivo `.doru` es una base de datos SQLite, y sincronizar
en vivo un proyecto **abierto** con una herramienta de sincronización de
archivos puede copiar el archivo a medio escribir y corromperlo. La práctica
segura es: cierra el proyecto (o la app) y detén cualquier otro proceso que
escriba antes de sincronizar. Un proyecto cerrado correctamente y en el que
nadie más escribe se puede copiar sin riesgo. Tras un cierre inesperado, abre el
proyecto una vez en Dóru para que SQLite pueda revertir cualquier diario
restante y luego ciérralo antes de copiar. Si el proyecto no se puede abrir,
aparta el archivo `.doru` dañado y cualquier diario restante antes de restaurar
una copia de seguridad.

El archivo `.doru` es binario y cambia en cada escritura, así que un historial
de control de versiones contendrá diferencias binarias en lugar de legibles; haz
commit con el proyecto cerrado, y recuerda que los cambios de esquema entre
compilaciones pueden hacer que un archivo más antiguo no se pueda leer.
