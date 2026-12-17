---
source-hash: 2940599328bc
---

# Atajos de teclado

Dóru sigue las convenciones habituales de los editores: en macOS los atajos usan
⌘, en Linux y Windows Ctrl; Mayús y Alt/Option (⌥) son iguales en todas partes. Las
combinaciones (con ⌘/Ctrl/Alt) funcionan desde cualquier sitio, incluidos los
campos de texto y la entrada del chat; escribir texto normal nunca activa un
atajo.

## Proyectos

| Acción | macOS | Linux / Windows |
| --- | --- | --- |
| Nuevo proyecto… | `⌘N` | `Ctrl+N` |
| Nueva ventana | `⌘⇧N` | `Ctrl+Shift+N` |
| Abrir proyecto… | `⌘O` | `Ctrl+O` |
| Guardar (importaciones sin guardar) | `⌘S` | `Ctrl+S` |
| Abrir ajustes | `⌘,` | `Ctrl+,` |

## Navegación

| Acción | macOS | Linux / Windows |
| --- | --- | --- |
| Atrás | `⌘[` | `Alt+←` |
| Adelante | `⌘]` | `Alt+→` |
| Alternar chat con el agente de IA | `⌘⌥B` | `Ctrl+Alt+B` |

Atrás y Adelante recorren el historial de navegación de la ventana: la pestaña
activa más, en la pestaña del árbol, la persona enfocada.

## Pestañas

| Acción | macOS | Linux / Windows |
| --- | --- | --- |
| Cerrar pestaña | `⌘W` | `Ctrl+W` |
| Pestaña siguiente | `⌘⇧]` / `Ctrl+Tab` | `Ctrl+Tab` / `⌘⇧]` |
| Pestaña anterior | `⌘⇧[` / `Ctrl+Shift+Tab` | `Ctrl+Shift+Tab` / `⌘⇧[` |
| Ir a la pestaña 1–9 | `⌘1`…`⌘9` | `Ctrl+1`…`Ctrl+9` |

Los atajos de siguiente y anterior funcionan en todas las plataformas: se acepta
tanto el par `Ctrl+Tab` como el par `⌘⇧]` / `⌘⇧[`. El cambio de pestaña da la
vuelta en los extremos. `⌘9` (`Ctrl+9`) salta a la última pestaña, incluso
cuando hay menos de nueve abiertas; un número más allá de la última pestaña
también aterriza en la última pestaña.

## Edición

| Acción | macOS | Linux / Windows |
| --- | --- | --- |
| Deshacer | `⌘Z` | `Ctrl+Z` |
| Rehacer | `⌘⇧Z` | `Ctrl+Shift+Z` |

Cada cambio del árbol hecho en la ventana — incluidas las ediciones del chat
integrado con un proveedor local o compatible con OpenAI — es un paso que se
puede deshacer. La importación de un archivo GEDCOM y la creación de un proyecto
no se pueden deshacer, y guardar una importación sin guardar restablece el
historial. Las ediciones hechas por un chat de agente ACP o un cliente MCP
externo se ejecutan en un proceso auxiliar separado y no se restauran con
deshacer/rehacer de la ventana. El historial de deshacer está en memoria y se
pierde cuando el proyecto se cierra o la app se reinicia.

## Lienzo y menús

- En el lienzo, `Enter` o `Space` selecciona una tarjeta o línea de familia
  enfocada, y `Escape` borra la selección. En una tarjeta de borrador, `Enter` o
  `Space` inicia la edición y `Escape` la cancela.
- Los menús admiten las teclas de flecha, `Home`/`End`, `Enter`/`Space`,
  `ArrowRight` para abrir un submenú, y `ArrowLeft`/`Escape` para cerrarlo.
- Los paneles emergentes de calendario se cierran con `Escape`; el menú del
  sistema de calendario admite navegación con flechas.
- El arrastre de pestañas se cancela con `Escape`.

## Mientras escribes

- **Chat**: `Enter` envía el mensaje; `Shift+Enter` inserta un salto de línea.
- **Notas**: pulsa **Añadir nota** para añadir una nota; `Enter` en el cuadro de
  notas no la envía.

## Elementos de menú estándar

En macOS, los menús nativos **Archivo**, **Edición**, **Ver**, **App** y
**Ventana** proporcionan los elementos y aceleradores estándar de la plataforma
para acciones de edición, ventana y app (copiar, cortar, pegar, seleccionar
todo, zoom, pantalla completa, recargar, herramientas de desarrollo, minimizar,
cerrar ventana, salir). En Linux y Windows los mismos comandos aparecen en el
botón **Menú** de la ventana; copiar, cortar, pegar y seleccionar todo también
funcionan mediante los atajos habituales de edición de texto, mientras que las
ventanas mismas se cierran con los controles de ventana del sistema operativo.

La página de editor vacía (que se muestra cuando todas las pestañas están
cerradas) muestra una selección rotativa de cinco atajos como recordatorio; abre
y cierra una pestaña para ver otro conjunto.
