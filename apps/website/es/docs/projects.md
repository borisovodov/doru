---
source-hash: 6e3a6d3766eb
---

# Proyectos, ventanas y enlaces

## El archivo de proyecto

Un proyecto es un único archivo `.doru`: una base de datos SQLite. Las fotos y
los escaneos son archivos normales en una carpeta `media/` junto a él, creada
cuando hace falta. El nombre del archivo es el nombre del proyecto; mover o
renombrar el archivo mueve o renombra el proyecto. Hay un árbol por archivo de
proyecto.

**Crear nuevo proyecto…** pide una ubicación y un nombre (por defecto `Árbol genealógico.doru`) y crea allí un proyecto nuevo y vacío. Los archivos existentes nunca se reemplazan: si el nombre elegido ya está en uso, Dóru pide otro nombre y deja el archivo existente intacto. **Abrir proyecto…** abre un archivo `.doru` existente. Abrir un proyecto que ya está abierto en una ventana enfoca esa ventana en lugar de abrir una segunda copia. Crear y guardar un proyecto requiere un sistema de archivos que admita enlaces duros, como una unidad local NTFS, APFS o ext4; en caso contrario, Dóru pide elegir otra carpeta.

La página de inicio lista hasta diez proyectos recientes, los más recientes
primero. Quita una entrada con su botón **Quitar de recientes**.

## Guardar

No hay botón Guardar para un proyecto guardado, porque cada cambio se guarda
mientras trabajas:

- Añadir, editar y eliminar registros y adjuntos se aplica de inmediato.
- Los editores existentes guardan cuando un campo pierde el foco. Salir de la
  pestaña o cerrar la ventana vuelca primero los cambios pendientes; si un
  guardado falla, la pestaña o la ventana sigue abierta y puedes reintentarlo.
- Las personas, fuentes, lugares, repositorios y tareas nuevas no se escriben
  hasta que pulsas **Crear**. Un registro nuevo al que le falta un valor
  obligatorio se muestra con un error y se descarta si lo cierras sin corregirlo.
- Muchas acciones se pueden deshacer con **Deshacer**; ver
  [Atajos de teclado](shortcuts.md).

**Guardar** (`⌘S`, `Ctrl+S` o el botón de la barra de título) solo se usa para un proyecto iniciado al abrir un archivo GEDCOM. Ese proyecto vive en una ubicación temporal con una marca `•` en el título hasta que lo guardas: el diálogo de guardado pide una nueva ubicación `.doru`, mueve allí el proyecto y su multimedia, y a partir de entonces el proyecto se autoguarda como cualquier otro. Los archivos existentes no se reemplazan; elige otro nombre si la ubicación ya está ocupada.

## Ventanas

Cada proyecto se abre en su propia ventana. **Nueva ventana** (`⌘⇧N`,
`Ctrl+Shift+N`) abre otra página de inicio sin cerrar el proyecto actual. Cerrar
la última ventana de proyecto en macOS deja la app en ejecución; volver a abrir
Dóru muestra la página de inicio.

Las ventanas de proyectos abiertas se restauran en el siguiente inicio. La lista
solo abre las ventanas de los proyectos — la disposición de las pestañas no se
restaura. En macOS, Dóru vuelve a conceder acceso a los archivos de proyectos
recientes mediante marcadores con alcance de seguridad, para que los proyectos
recientes se vuelvan a abrir de forma fiable incluso en compilaciones
confinadas.

## Archivos y enlaces

- **Asociaciones de archivos.** Abrir un archivo `.doru` desde el gestor de
  archivos inicia Dóru (o enfoca la ventana en ejecución) y abre el proyecto.
  Los archivos `.ged` y `.gdz` se abren igual e inician una importación (ver más
  abajo). En Windows instalado con Scoop, las asociaciones de archivos son
  opcionales: importa una vez el archivo `install-associations.reg` de la carpeta
  de la aplicación de Scoop para registrarlas.
- **Enlaces `doru://`.** La app registra el esquema de URL `doru://`, así que un
  enlace `doru://open?path=…` abre el proyecto — o importa un archivo
  `.ged`/`.gdz` — incluso cuando la app aún no está en ejecución.

Para enlaces `doru://`:

- La ruta debe ser una **ruta absoluta** y estar **codificada para URL** (`%20`
  para espacios, etc.), por ejemplo
  `doru://open?path=%2FUsers%2Fyou%2FFamily.doru`.
- Si la app no está en ejecución, el enlace la inicia y abre el proyecto de
  inmediato. Si la app ya está en ejecución, el proyecto se abre en la instancia
  activa — nunca se inicia una segunda instancia, y la ventana del proyecto ya
  abierto recibe el foco.
- Los enlaces solo funcionan con los tipos de archivo que la app abre
  directamente: proyectos `.doru` y archivos GEDCOM `.ged`/`.gdz`.

En macOS, `open "doru://open?path=…"` envía el enlace desde la terminal o desde
otras apps; en Linux, `xdg-open` hace lo mismo.

## Abrir archivos GEDCOM

Dóru importa archivos GEDCOM 5.x y 7.0 (`.ged`) y archivos GEDZIP (`.gdz`) cuando
los abres desde el gestor de archivos, los pasas en la línea de comandos o los
abres mediante un enlace `doru://`. La importación crea un proyecto nuevo aún no
guardado, nombrado según el archivo importado; su ventana muestra la marca `•` y
el botón **Guardar**. Guárdalo como `.doru` como se describe arriba.

La importación es un mapeo al modelo propio de Dóru, no una copia bit a bit: los
campos y datos de fabricantes que Dóru no modela se omiten. Los elementos
multimedia de un archivo GEDZIP, los archivos locales junto al archivo `.ged`
(dentro de la misma carpeta) y las URL `http(s)` simples se copian o descargan
en la carpeta `media/` del proyecto cuando son imágenes JPEG o AVIF. Los archivos
no compatibles se registran y se omiten; una descarga remota fallida se queda
como referencia multimedia externa con una imagen de marcador.
