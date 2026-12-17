---
source-hash: b3c8ed481af5
---

# Multimedia

Un registro multimedia es un archivo de imagen (o un enlace de imagen externo),
su título y su fecha histórica, y los registros a los que está vinculado. La
vista **Multimedia** lista toda la biblioteca; haz clic en un registro multimedia
para abrir su pestaña.

## Añadir medios

**Añadir medios** abre un menú con dos opciones:

- **Desde el ordenador…** abre un selector de archivos de selección múltiple
  para imágenes JPEG y AVIF. Las imágenes JPEG se convierten a AVIF; los archivos
  AVIF se conservan tal cual. Cada archivo se guarda bajo `media/` junto al
  archivo `.doru`. Los archivos se nombran por su contenido, así que añadir la
  misma imagen dos veces comparte un solo archivo. Los archivos no compatibles se
  omiten, y la app rechaza archivos de más de 100 MB, imágenes de más de 100
  megapíxeles y archivos AVIF animados.
- **Desde un enlace** pide un enlace `http(s)` directo a una imagen JPEG o AVIF.
  Dóru descarga la imagen y la guarda como copia AVIF local; el enlace de origen
  no se conserva en el registro. Si el enlace falla al descargar o no es una
  imagen compatible, se muestra un error y no se añade nada.

La multimedia también se puede añadir directamente desde la sección
**Multimedia** de un registro con su control **Añadir medios**.

## Registros multimedia

La pestaña multimedia muestra la vista previa, los campos **Título** y
**Fecha**, y el selector **Relacionado con**. Un registro multimedia se puede
vincular a una o varias personas, familias, eventos, fuentes, lugares o tareas.
**Notas**, **Citas de fuentes** y **Tareas** adjuntan registros a la propia
multimedia. La multimedia no tiene sección de contactos.

**Eliminar multimedia** pide confirmación y elimina el registro y, cuando ningún
otro registro lo referencia, su copia local del archivo. Eliminar la copia del
archivo no se puede deshacer, aunque deshacer restaure el registro de la base de
datos. Una referencia multimedia externa sin archivo local (por ejemplo, una
descarga remota fallida de un archivo GEDCOM importado) muestra una imagen de
marcador.

## Foto principal y vínculos

En la sección **Multimedia** de un registro, las fichas muestran las imágenes
vinculadas:

- La estrella **Marcar como foto principal** elige la foto principal del
  registro, que luego se muestra en la tarjeta o el encabezado. La primera imagen
  local vinculada visible se usa cuando no hay un vínculo principal definido.
- **Abrir multimedia** abre la pestaña multimedia.
- **Desvincular de este registro** elimina solo este vínculo, incluido el último;
  el registro multimedia permanece en la biblioteca.
- **Eliminar multimedia** elimina el registro multimedia y su copia de archivo
  sin referenciar.
- **Adjuntar multimedia existente** vincula un registro multimedia existente a
  este registro.

Eliminar un registro de destino elimina solo sus vínculos, así que la multimedia
puede quedarse sin vínculos y sigue listada en la vista Multimedia. En un archivo
GEDCOM importado, un registro `OBJE` con varios archivos se convierte en una
tarjeta multimedia por archivo; los formatos alternativos `TRAN` no se importan.
