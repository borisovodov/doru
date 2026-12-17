---
source-hash: edfd6a52d6b0
---

# La ventana de la app

Una ventana de Dóru es un espacio de trabajo: un proyecto, una barra de
actividades y una barra lateral a la izquierda, un área de edición con pestañas
y el panel Chat con el agente a la derecha.

## Barra de título y menús

- La barra de título muestra el nombre del proyecto (el nombre del archivo
  `.doru` sin la extensión). Un proyecto importado aún no guardado muestra el
  nombre de su archivo importado con una marca `•`.
- **Atrás** y **Adelante** recorren el historial de navegación de la ventana.
- **Guardar** aparece solo para un proyecto importado aún no guardado.
- **Alternar chat con el agente de IA** muestra u oculta el panel de chat.
- En macOS la app tiene una barra de menús nativa. En Linux y Windows los mismos
  comandos **Archivo**, **Edición** y **Ver** están en un botón **Menú** de la
  barra de título.

## Barra de actividades y barra lateral

La barra izquierda contiene las vistas. Al hacer clic en una vista se abre; la
barra lateral junto a la barra izquierda lista los registros de esa vista.

- **Árbol genealógico** — el lienzo del árbol. Ocupa el área del editor, así que
  la barra lateral se oculta mientras está activo.
- **Personas** — todas las personas; abre una pestaña del editor de persona.
- **Familias** — todas las familias; abre una pestaña del editor de familia.
- **Lugares** — todos los lugares; abre una pestaña del editor de lugar.
- **Tareas** — todas las tareas; abre una pestaña del editor de tarea.
- **Fuentes** — alterna entre **Fuentes** y **Repositorios**; abre una pestaña
  del editor de fuente o de repositorio.
- **Multimedia** — la biblioteca multimedia; abre una pestaña del editor
  multimedia.
- **Ajustes** — el engranaje de abajo abre la pestaña Ajustes.

La barra lateral y el panel Chat con el agente se pueden redimensionar
arrastrando el separador entre los paneles.

## Pestañas

Todo lo que no es una vista de la barra lateral se abre como una pestaña en el
área del editor: los editores de persona, familia, hecho, fuente, lugar,
repositorio, tarea y multimedia, además de **Árbol genealógico**, **Ajustes** y
**Avisos de terceros**. Las pestañas siguen vivas al cambiar entre ellas. Cierra
una pestaña con su botón de cerrar, con el clic central o con `⌘W` / `Ctrl+W`;
arrastra las pestañas para reordenarlas. El cambio de pestaña se registra en el
historial de navegación de la ventana, así que **Atrás** y **Adelante** vuelven
a las pestañas visitadas anteriormente.

Cuando todas las pestañas están cerradas, el área del editor muestra una
selección rotativa de atajos de teclado. La página de bienvenida (Crear nuevo
proyecto, Abrir proyecto y la lista de proyectos recientes) se muestra en una
ventana sin proyecto.

## Historial de navegación

Cada ubicación que visitas — la pestaña activa y, para la pestaña del árbol, la
persona enfocada — se registra en un único historial a nivel de ventana. Los
botones Atrás y Adelante de la barra de título, sus atajos y el doble clic en una
tarjeta del árbol para volver a enfocarla usan todos el mismo historial. Cambiar
de pestaña y enfocar a una persona añaden entradas; cerrar una pestaña la salta
cuando navegas hacia atrás.

## Idioma y fechas

El idioma de la interfaz sigue al sistema operativo; no hay un ajuste de idioma
en la app. Dóru incluye 17 idiomas. Las preferencias regionales para el orden y
el separador de las fechas numéricas también provienen de la configuración
regional del sistema operativo, incluso cuando el idioma de la interfaz es el
inglés.

## Ajustes

La pestaña **Ajustes** tiene cuatro secciones: **Proveedor de IA**, **Tema**,
**Diagnóstico** y **Acerca de**. Ver [Ajustes](settings.md).
