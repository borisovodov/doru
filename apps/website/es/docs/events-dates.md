---
source-hash: fafc70f33317
---

# Eventos, hechos y fechas

Los editores de persona y familia dividen sus hechos en **Eventos** (cosas que
ocurrieron: Nacimiento, Defunción, Matrimonio, …) y **Hechos** (atributos:
Ocupación, Residencia, Educación, …). La misma distinción se aplica en la
pestaña de hecho completo.

## Eventos frente a hechos

| Registro | Eventos | Hechos |
| --- | --- | --- |
| Persona | Adopción, Bautismo, Bar/Bat Mitzvah, Nacimiento, Bendición, Entierro, Censo, Bautizo, Bautizo de adulto, Confirmación, Cremación, Defunción, Emigración, Primera comunión, Graduación, Inmigración, Naturalización, Ordenación, Homologación del testamento, Jubilación, Testamento | Casta, Descripción física, Educación, Nacionalidad, Número de hijos, Número de matrimonios, Ocupación, Propiedad, Religión, Residencia, Número de la seguridad social, Título |
| Familia | Anulación del matrimonio, Censo, Divorcio, Demanda de divorcio, Esponsales, Amonestaciones matrimoniales, Contrato matrimonial, Licencia matrimonial, Matrimonio, Convenio matrimonial | Número de hijos, Residencia |

Los menús **Añadir evento** y **Añadir hecho** muestran solo los tipos permitidos
para ese registro. Elegir un tipo crea la fila de inmediato y abre un editor
rápido en línea con la fecha y la descripción (eventos) o el valor (hechos). La
fila tiene insignias de adjuntos, **Abrir en una pestaña** y un botón de
eliminar. Es en la pestaña de hecho completo donde se define un lugar, una
dirección, una causa, una institución, una afiliación religiosa, detalles de
adopción y adjuntos.

## La pestaña de hecho completo

- El tipo se muestra como etiqueta y no se puede cambiar tras crearlo.
- **No ocurrió** niega una afirmación de evento (por ejemplo `NO DEAT`). Se
  ofrece para tipos de evento.
- **Valor** contiene la descripción o el valor del atributo.
- **Familia relacionada** vincula un evento de Adopción, Nacimiento o Bautizo a
  una familia. Un evento de Adopción también tiene **Adoptado por** (Padre,
  Madre, Ambos) y **Frase de adopción**.
- **Fecha** usa el editor de fechas descrito abajo.
- **Lugar** muestra el lugar vinculado y permite abrirlo, desvincularlo, crear un
  lugar nuevo por nombre o vincular un lugar existente.
- **Causa**, **Institución** y **Religión** son detalles de texto libre.
- **Dirección** es la dirección privada del hecho (ver
  [Lugares, direcciones y contactos](places.md)).
- **Notas**, **Citas de fuentes**, **Multimedia**, **Contactos** y **Tareas** son
  las secciones de adjuntos del hecho.
- **Eliminar** elimina el hecho.

## Fechas

Cada fecha usa un único editor: un campo de texto, una lista **Tipo de fecha** y
un control de calendario. La lista de tipos ofrece Exacta, Aproximada, Antes,
Después, Entre, De…a, Estimada y Calculada. Entre y De…a muestran campos de
inicio y fin. El control de calendario ofrece los calendarios Gregoriano,
Juliano, Republicano francés y Hebreo, además de cualquier calendario
personalizado importado de un archivo GEDCOM; una fecha tiene un solo calendario
para todo su valor, incluidas ambas cotas de un rango.

- El campo de texto acepta fechas numéricas estructuradas: un año, año y mes, el
  orden día/mes/año regional del sistema operativo o fechas ISO. Las fechas fuera
  del calendario gregoriano usan los códigos de mes del calendario. Cualquier
  otra cosa se rechaza con la indicación **Fecha no válida** y se conserva el
  valor anterior.
- Hay un panel emergente de calendario para fechas gregorianas; tiene navegación
  por mes y año, **Hoy** y **Borrar**. El campo de texto de una fecha no
  gregoriana se vacía editando su texto.
- Las frases de texto libre, las horas del día, los años dobles y las fechas
  antes de nuestra era no se guardan.
- Una fecha sin valor y sin tipo seleccionado no se guarda; borrar todas las
  partes elimina la fecha.

## Dirección

Un hecho tiene como máximo una dirección privada: un campo **Dirección**
multilínea más Ciudad, Región, Código postal y País. Borrar todos los campos de
la dirección y guardar elimina la dirección. No hay una lista ni una pestaña de
direcciones separada; la dirección de una persona es un hecho de residencia.
