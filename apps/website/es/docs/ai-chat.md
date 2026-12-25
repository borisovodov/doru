---
source-hash: 936ca61bd37b
---

# Chat de IA

El chat de IA integrado en la app, **Chat con el agente**, permite a un asistente
leer y editar tu árbol mediante herramientas integradas. Funciona con cualquier
proveedor de IA configurado; ver
[Proveedores y modelos de IA](ai-providers.md).

## Abrir el panel de chat

El panel **Chat con el agente** está en el lado derecho de la ventana. Muéstralo
u ocúltalo con el botón de la barra de título, **Ver → Alternar chat con el
agente de IA**, o `⌘⌥B` (`Ctrl+Alt+B` en Linux y Windows). Arrastra su separador
izquierdo para cambiar su tamaño. El panel es de nivel de ventana: sigue igual
cuando cambias de pestaña. Está abierto por defecto, y su estado abierto no se
recuerda entre lanzamientos.

Si aún no hay un proveedor de IA configurado y está seleccionado Dóru AI, el panel ofrece **Descargar Dóru AI** para el modelo local y, debajo, **Abrir ajustes**. Durante la descarga se muestran en su lugar el progreso y la cancelación; al cancelar vuelven ambas opciones. Cuando el modelo está instalado, se abre el chat. Si hay otro proveedor seleccionado pero sin configurar, el panel muestra solo **Abrir ajustes**.

## Sesiones de chat

El encabezado del panel gestiona conversaciones guardadas por proyecto:

- El selector **Sesión de chat** lista las sesiones guardadas; **Nuevo chat**
  crea una, y **Eliminar chat** elimina la sesión activa de inmediato sin
  confirmación. Estos controles están desactivados mientras se ejecuta una
  respuesta.
- Una sesión nueva se llama **Chat sin título**. Tras el primer mensaje, toma
  como título el primer mensaje del usuario, recortado a 60 caracteres como
  máximo. No hay acción de renombrar.
- Las sesiones se guardan en el directorio de datos de la app, no dentro del
  archivo `.doru`; ver [Archivos de configuración](configuration.md). Una
  importación GEDCOM aún no guardada usa una clave de proyecto temporal, así que
  sus sesiones quedan separadas tras guardarla.

## Mensajes y respuestas

- Escribe en el cuadro de mensaje y pulsa `Enter` para enviar; `Shift+Enter`
  inserta un salto de línea.
- Mientras se transmite una respuesta, el botón **Enviar** pasa a ser **Detener**
  y aparece un indicador de pensamiento. **Detener** cancela la ejecución, retira
  el intercambio en curso y devuelve tu texto al campo de entrada para editarlo.
  Un intercambio cancelado no se guarda. Los cambios de herramientas que ya se
  ejecutaron permanecen aplicados: con Dóru AI, Ollama, LM Studio o un proveedor
  personalizado compatible con OpenAI se pueden deshacer en la ventana, mientras
  que los cambios de un agente ACP no se pueden deshacer desde la ventana.
- Las respuestas renderizan Markdown (títulos, listas, tablas, listas de tareas,
  bloques de código). El HTML sin procesar no se renderiza y las imágenes no se
  cargan. Los enlaces se abren en tu navegador y solo se permiten enlaces
  `http:`/`https:`.
- La actividad de las herramientas aparece bajo la respuesta como pasos
  **Herramienta: nombre** con un resultado acortado (unos 400 caracteres) o un
  mensaje de error.
- Cada respuesta con texto o un error tiene un botón **Copiar respuesta** que
  copia su Markdown sin procesar al portapapeles.
- Se ejecuta una respuesta a la vez por ventana. Los errores se muestran en la
  respuesta como una alerta y se guardan en la transcripción de la sesión.

## Lo que el agente puede cambiar

El chat y los clientes MCP externos comparten un mismo conjunto de herramientas:

- `query_persons`, `get_person` y `get_stats` leen personas y familias.
- `add_person` y `update_person` añaden una persona o editan el sexo y los
  nombres.
- `add_relative` crea o vincula un hijo, cónyuge, progenitor o hermano.
- `get_family` y `update_family` leen una familia y quitan parejas o hijos, o
  cambian los tipos de relación de los hijos.
- `add_fact`, `update_fact` y `delete_fact` añaden, editan y eliminan hechos y
  eventos en una persona o familia.

Las herramientas cubren solo personas, nombres, familias, hechos y los lugares vinculados a los hechos. No pueden
editar fuentes, notas, citas, multimedia, direcciones, repositorios ni
tareas. El agente no ve automáticamente tu pestaña abierta ni la persona
enfocada; busca las cosas con sus herramientas. Los argumentos de las
herramientas se comprueban antes de ejecutarse, pero no hay avisos de
confirmación ni de permiso — las ediciones se aplican de inmediato.

## Deshacer e historial

Las ediciones hechas por el chat integrado con Dóru AI, Ollama, LM Studio o un
proveedor personalizado compatible con OpenAI se ejecutan en el historial propio
de la ventana y se pueden deshacer con **Deshacer**. Las ediciones hechas por un
**agente ACP** se ejecutan en un proceso auxiliar separado y no se pueden
deshacer desde la ventana; ver
[Servidor MCP y agentes externos](mcp.md). El historial de deshacer está en
memoria y se pierde cuando el proyecto se cierra o la app se reinicia. La
transcripción del chat es el único registro de lo que hizo el agente — no hay un
registro de auditoría aparte.

## Prompts de ejemplo

- *«Encuentra a todos los nacidos antes de 1850.»*
- *«Añade a Iván Petrov un hijo llamado Alexéi, nacido alrededor de 1923.»*
- *«Elimina el alias adicional Anya de Anna Kovaleva.»*
- *«Marca a Piotr Petrov como hijo adoptado en la familia de Iván Petrov.»*
