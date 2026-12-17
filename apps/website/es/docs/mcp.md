---
source-hash: 6de3c8772b39
---

# Servidor MCP y agentes externos

Cualquier cliente MCP — Claude Desktop, Cursor, agentes de programación — puede
leer y editar tu árbol. El mismo binario de Electron se ejecuta como servidor
MCP sin interfaz mediante stdio.

## Iniciar el servidor

Ejecuta Dóru con `--mcp-server` seguido de la ruta absoluta al proyecto:

```sh
doru --mcp-server /absolute/path/to/family.doru
```

La ruta debe existir ya, salvo que quieras crear un proyecto nuevo y vacío en
esa ruta. Usa la ruta completa al binario instalado, porque `doru` no está
necesariamente en tu `PATH`:

| Plataforma | Comando |
| --- | --- |
| macOS | `/Applications/Doru.app/Contents/MacOS/Doru --mcp-server /path/family.doru` |
| Linux (AppImage) | `~/Applications/Doru.AppImage --mcp-server /path/family.doru` |
| Linux (Flatpak) | `flatpak run org.doru.doru --mcp-server /path/family.doru` |
| Windows (Scoop) | `%USERPROFILE%\scoop\apps\doru\current\doru.exe --mcp-server C:\path\family.doru` |

El servidor es **sin interfaz y sin estado**: sin ventana, sin icono en el Dock,
sin sesiones de chat. Abre el archivo `.doru` directamente, habla JSON-RPC por
stdio y termina cuando el cliente se desconecta. Usa un perfil de datos de
usuario temporal que se elimina al salir limpiamente (salvo que `DORU_USER_DATA`
esté definido), así que nunca entra en conflicto con un perfil gráfico en
ejecución. La salida estándar transporta el protocolo; los registros van a la
salida de error estándar. Si un cliente no puede iniciar el servidor, ejecuta el
comando en una terminal para ver el error.

## Configuración del cliente

Apunta tu cliente MCP al binario y a la ruta del proyecto:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": ["--mcp-server", "/Users/you/FamilyHistory/family.doru"]
    }
  }
}
```

En Linux y Windows usa el comando correspondiente de la tabla de arriba para
`"command"`. Solo se admite el transporte stdio; el servidor no expone recursos
ni prompts.

## Herramientas

El servidor expone las mismas herramientas que el chat integrado:

| Herramienta | Qué hace |
| --- | --- |
| `tree_query` | Busca personas por nombre, sexo, hechos y fechas, con paginación; devuelve resúmenes compactos |
| `tree_get` | Lee una persona con sus nombres, hechos y familias |
| `tree_stats` | Devuelve el número de personas y de familias |
| `person_add` | Añade una persona independiente con sus nombres y sexo |
| `person_update` | Cambia el sexo, edita o añade nombres, o elimina nombres |
| `tree_add_relative` | Crea o vincula un hijo, cónyuge, progenitor o hermano; elige una familia cuando hay varias |
| `family_get` | Lee una familia con sus parejas, hijos, relaciones y hechos |
| `family_update` | Quita parejas o hijos, o cambia el tipo de relación de un hijo |
| `fact_add` | Añade un evento vital o un atributo a una persona o familia; acepta fechas en texto amigable |
| `fact_update` | Edita un hecho existente; los campos omitidos conservan sus valores |
| `fact_delete` | Elimina un hecho de su persona o familia |

Los nombres de las herramientas permanecen en inglés independientemente del
idioma de la interfaz. Los argumentos de las herramientas se validan antes de
ejecutarse; muchas herramientas exigen ids exactos de un resultado anterior de
`tree_query`, `tree_get` o `family_get`. La cobertura se limita a personas,
nombres, familias y hechos: las notas, fuentes, citas, multimedia, lugares,
direcciones, repositorios y tareas no se pueden editar mediante herramientas
MCP.

## Concurrencia, recarga en vivo y deshacer

Cualquier número de clientes puede apuntar al mismo archivo a la vez, junto a una
ventana de Dóru abierta. SQLite serializa a los escritores; una escritura espera
brevemente (hasta 5 segundos) cuando otro escritor está ocupado y falla si el
archivo sigue ocupado más tiempo. Una ventana de Dóru abierta vigila el archivo
del proyecto y recarga el árbol cuando un cliente externo escribe en él.

Cada proceso auxiliar tiene su propio historial de deshacer en memoria, así que
las ediciones hechas mediante clientes MCP externos o agentes ACP **no** se
restauran con deshacer/rehacer de la ventana de escritorio; se ven en la ventana
abierta mediante la recarga en vivo. La transcripción del chat no se actualiza
con los clientes externos.

## Agentes ACP

Un agente ACP configurado en **Ajustes → Proveedor de IA** usa el mismo
mecanismo: Dóru lanza este asistente `--mcp-server` y se lo pasa al agente, así
que el agente obtiene todo el conjunto de herramientas mediante MCP. Ver
[Proveedores y modelos de IA](ai-providers.md) para la configuración de ACP.
