---
source-hash: 5842427b76e7
---

# Lienzo del árbol genealógico

El árbol se abre como un lienzo interactivo en la pestaña **Árbol genealógico**.
La barra de actividades izquierda contiene las listas de registros; el lienzo
muestra los familiares de la persona enfocada a su alrededor.

## Moverse por el lienzo

- **Desplazamiento** arrastrando el fondo, o desplázate con la rueda del ratón o
  el gesto de dos dedos del trackpad. **Zoom** con `Ctrl`+desplazamiento
  (`Cmd`+desplazamiento en macOS) o un gesto de pellizco. Los tres botones de la
  esquina inferior izquierda alejan, acercan y **Ajustan a pantalla**.
- **Recentrar** en una persona haciendo doble clic en su tarjeta o usando la
  acción **Enfocar en la persona** de la barra de herramientas de la tarjeta o de
  la cabecera del editor de la persona. La vista **Personas** solo abre la
  pestaña del editor de la persona.
- **Atrás** y **Adelante** en la barra de título vuelven a las pestañas y
  ubicaciones anteriores del árbol.

## Qué muestra el gráfico

- **Antepasados y descendientes** se muestran juntos: cuatro generaciones
  encima del foco y cuatro debajo.
- **Hermanos y cónyuges** de cada persona directa aparecen junto a su tarjeta,
  un nivel de profundidad. Cuando hay más familiares fuera del diagrama, una
  flecha corta en el borde de la tarjeta indica su dirección: hacia arriba para
  progenitores ocultos, hacia abajo para hijos ocultos y hacia los lados para
  hermanos o cónyuges ocultos. La flecha es solo una pista y no abre nada.
- Una persona con varias uniones o varias familias de progenitores aparece con
  líneas de familia separadas; cada unión y cada familia de progenitores se
  dibuja explícitamente.
- Hacer clic en una parte vacía del lienzo borra la selección. Las tarjetas se
  disponen automáticamente y no se pueden arrastrar; no hay un ajuste de
  plegar/desplegar.

## Tarjetas

Cada tarjeta muestra la foto principal de la persona (o un avatar con las
iniciales cuando no hay foto), su nombre, los años de vida (con `†` cuando la
persona está fallecida) e insignias pequeñas que cuentan notas, fuentes citadas
y multimedia. El borde izquierdo marca la línea paterna en azul y la línea
materna en rosa. El marco de acento marca la tarjeta seleccionada y la persona
enfocada.

## Añadir familiares

Selecciona una tarjeta para mostrar su barra de herramientas:

- **Añadir familiar** abre un menú con **Hijo**, **Cónyuge**, **Progenitor** y
  **Hermano**. Aparece una nueva tarjeta de borrador junto a la persona; escribe
  el nombre y el apellido, elige Femenino o Masculino si quieres y confirma con
  la marca de verificación. La cruz descarta el borrador. **Cónyuge** siempre
  crea una familia nueva. Cuando varias familias encajan con un hijo, progenitor
  o hermano, el menú muestra un submenú con la familia concreta, más una opción
  de familia nueva cuando corresponde.
- **Editar** abre el editor completo de la persona como pestaña.
- **Enfocar en la persona** sitúa a esta persona en el centro del diagrama. La
  misma acción está en la cabecera del editor de la persona, donde también cambia
  a la pestaña **Árbol genealógico**.
- Eliminar a una persona se hace en el editor de persona, no desde el lienzo.

Un árbol nuevo (vacío) muestra una tarjeta de borrador con la etiqueta **Añadir
la primera persona**. Haz clic en ella (o pulsa `Enter` o `Space`) para abrir el
mismo formulario pequeño; al guardarlo se crea la primera persona.

Si un guardado falla, el lienzo muestra un aviso en la parte inferior derecha.
Cuando un cambio se guardó pero la vista no se pudo actualizar, el aviso ofrece
**Reintentar**.

## Líneas de familia

Haz clic en una línea de familia para seleccionarla. Su barra de herramientas
ofrece **Añadir a la familia** y **Editar familia**:

- **Añadir a la familia** añade un hijo cuando la familia tiene al menos una
  pareja, y añade la pareja que falta cuando la familia tiene una pareja y al
  menos un hijo.
- **Editar familia** abre la pestaña del editor de familia. Una familia sin
  parejas solo muestra **Editar familia**.

Ver [Familias](families.md) para el editor de familia.

## Teclado

Las tarjetas se pueden enfocar con el teclado. `Enter` o `Space` selecciona una
tarjeta enfocada, `Escape` borra la selección, y el doble clic vuelve a enfocar
una tarjeta con el puntero. Las líneas de familia son botones enfocables con su
propia activación `Enter`/`Space`. En una tarjeta de borrador, `Enter` o `Space`
inicia la edición y `Escape` la cancela. Las teclas Suprimir y Retroceso no están
asociadas en el lienzo.
