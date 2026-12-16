---
source-hash: 66a1214447fe
---

# Familias

Una familia (una unión) reúne hasta dos parejas y sus hijos. Las familias
crecen desde el lienzo: **Añadir familiar** en una tarjeta crea un hijo,
cónyuge, progenitor o hermano en una familia, y **Añadir a la familia** en una
línea de familia añade un hijo o la pareja que falta.

## Abrir una familia

La vista **Familias** lista cada familia con su etiqueta, número de hijos y la
fecha de un evento de matrimonio cuando existe. Haz clic en una familia allí, o
en su línea en el lienzo y elige **Editar familia**, para abrir la pestaña del
editor de familia. El título de la pestaña es el nombre de las parejas unidos
con `&`, o el nombre del primer hijo cuando la familia no tiene parejas.

## Parejas

La sección de parejas se titula **Pareja**, **Marido**, **Mujer** o **Marido y
mujer** según el sexo de las parejas actuales. Usa **Elige una persona** y
**Añadir cónyuge** (o **Añadir marido** / **Añadir esposa**) para añadir una
persona existente; una familia puede tener como máximo dos parejas. Los miembros
existentes no se ofrecen de nuevo. Quita a una pareja con el botón de quitar de
su fila. Los editores de familia solo vinculan personas existentes — usa el
lienzo para crear una persona nueva.

## Hijos

La sección **Hijos** lista a los hijos. Usa **Elige una persona** y **Añadir
hijo** para añadir una persona existente. Cada hijo tiene un tipo de relación
para cada progenitor — **Nacimiento**, **Adopción**, **Acogida** o **Hijastro** —
con etiquetas que siguen el sexo de los progenitores: padre y madre para una
pareja de sexos distintos o un progenitor solo, o progenitor 1 y progenitor 2 /
el nombre del progenitor para familias del mismo sexo o de sexo desconocido.
Quita a un hijo con el botón de quitar de su fila.

## Eventos y hechos

Cada familia tiene sus propias secciones **Eventos** y **Hechos**. Los eventos
familiares incluyen Matrimonio, Divorcio, Esponsales y eventos similares; los
hechos familiares incluyen Número de hijos y Residencia. Usan el mismo editor
rápido y la misma pestaña de hecho completo que los eventos y hechos de una
persona — ver [Eventos, hechos y fechas](events-dates.md).

## Fuentes, notas, multimedia y tareas

El editor de familia tiene secciones **Citas de fuentes**, **Notas**,
**Multimedia** y **Tareas**. Una familia no tiene sección de contactos.
**Eliminar familia** elimina la familia, sus eventos y sus adjuntos en un solo
paso que se puede deshacer; eliminar una familia borra las marcas de adopción y
los vínculos evento-familia de los hechos supervivientes y los restaura al
deshacer.

## Orden

Las parejas, los hijos y las familias de una persona se muestran en un orden
derivado — el orden no se guarda, no se puede arrastrar y puede cambiar cuando
cambian los nombres, las fechas o los sexos:

- Las parejas se ordenan por sexo, fecha de nacimiento, nombre e id.
- Los hijos se ordenan por fecha de nacimiento, luego bautizo o bautismo como
  alternativa, luego nombre e id.
- Las uniones de una persona se ordenan por el primer evento familiar positivo
  con fecha (un evento de matrimonio con fecha primero), luego por momento de
  creación e id. Las familias de progenitores se ordenan primero por tipo de
  relación (nacimiento, adopción, acogida, hijastro), luego por la misma regla
  de unión.
