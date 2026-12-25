---
source-hash: ff90133e8c74
---

# Servidor MCP y agentes externos

Cualquier cliente MCP — Claude Desktop, OpenCode, Cursor, agentes de programación — puede leer y editar tu árbol. Dóru incluye un pequeño servidor MCP headless como una entrada normal de Node; tu cliente lo ejecuta con el ejecutable instalado de Dóru en modo Node, así que no hace falta instalar Node.js, abrir una ventana ni iniciar Chromium.

## Iniciar el servidor

Indica al cliente el ejecutable instalado, la entrada incluida `mcp.js` y la ruta absoluta al proyecto, y define `ELECTRON_RUN_AS_NODE=1` para que el ejecutable se ejecute como Node en lugar de iniciar la aplicación de escritorio:

| Plataforma | Ejecutable | Entrada MCP |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| macOS               | `/Applications/Doru.app/Contents/MacOS/Doru`                              | `/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js`        |
| Linux (AppImage)    | `~/Applications/Doru.AppImage`                                            | `~/.config/Doru/mcp/mcp.js`                                                 |
| Linux (Flatpak)     | `flatpak`                                                                 | `~/.var/app/org.doru.doru/config/Doru/mcp/mcp.js`                           |
| Windows (Scoop)     | `%USERPROFILE%\scoop\apps\doru\current\doru.exe`                          | `%USERPROFILE%\scoop\apps\doru\current\resources\app.asar\out\main\mcp.js`  |

La ruta del proyecto debe existir ya, salvo que quieras crear un proyecto vacío nuevo allí. Usa rutas completas, porque `doru` no está necesariamente en tu `PATH`. En AppImage y Flatpak, abre Dóru una vez tras instalar o actualizar: el inicio de la aplicación copia la entrada MCP autónoma actual al directorio de datos de usuario de la tabla.

El servidor es **headless y sin estado**: sin ventana, icono en el dock, perfil de navegador ni sesiones de chat. Abre el archivo `.doru` directamente, habla JSON-RPC por stdio y sale cuando el cliente se desconecta. Nunca entra en conflicto con un perfil GUI en ejecución. La salida estándar lleva el protocolo; los registros van a la salida de error. Si un cliente no puede iniciar el servidor, ejecuta el comando en una terminal:

```sh
ELECTRON_RUN_AS_NODE=1 "/Applications/Doru.app/Contents/MacOS/Doru" \
  "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js" \
  "/Users/you/FamilyHistory/family.doru"
```

## Configuración del cliente

Para clientes con el formato clásico `mcpServers` (Claude Desktop, Cursor, …), usa el ejecutable y la entrada de la tabla:

```json
{
  "mcpServers": {
    "doru": {
      "command": "/Applications/Doru.app/Contents/MacOS/Doru",
      "args": [
        "/Applications/Doru.app/Contents/Resources/app.asar/out/main/mcp.js",
        "/Users/you/FamilyHistory/family.doru"
      ],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

Para OpenCode, añade el servidor en `mcp.servers` y pasa la variable mediante `environment`:

```json
{
  "mcp": {
    "servers": {
      "doru": {
        "type": "local",
        "command": [
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\doru.exe",
          "C:\\Users\\you\\scoop\\apps\\doru\\current\\resources\\app.asar\\out\\main\\mcp.js",
          "D:\\FamilyHistory\\family.doru"
        ],
        "environment": { "ELECTRON_RUN_AS_NODE": "1" },
        "protocol": "legacy"
      }
    }
  }
}
```

En Linux y Windows usa el ejecutable y la entrada adecuados de la tabla anterior. En Linux Flatpak ejecuta `flatpak run --env=ELECTRON_RUN_AS_NODE=1 org.doru.doru <entry> <project>`. Solo se admite el transporte stdio; el servidor no expone recursos ni prompts.

## Herramientas

El servidor expone las mismas herramientas que el chat integrado:

| Herramienta | Qué hace |
| --- | --- |
| `query_persons` | Busca personas por nombre, sexo, hechos y fechas, con paginación; devuelve resúmenes compactos |
| `get_person` | Lee una persona con sus nombres, hechos y familias |
| `get_stats` | Devuelve el número de personas y de familias |
| `add_person` | Añade una persona independiente con sus nombres y sexo |
| `update_person` | Cambia el sexo, edita o añade nombres, o elimina nombres |
| `add_relative` | Crea o vincula un hijo, cónyuge, progenitor o hermano; elige una familia cuando hay varias |
| `get_family` | Lee una familia con sus parejas, hijos, relaciones y hechos |
| `update_family` | Quita parejas o hijos, o cambia el tipo de relación de un hijo |
| `add_fact` | Añade un evento vital o un atributo a una persona o familia; acepta fechas en texto amigable |
| `update_fact` | Edita un hecho existente; los campos omitidos conservan sus valores |
| `delete_fact` | Elimina un hecho de su persona o familia |

Los nombres de las herramientas permanecen en inglés independientemente del
idioma de la interfaz. Los argumentos de las herramientas se validan antes de
ejecutarse; muchas herramientas exigen ids exactos de un resultado anterior de
`query_persons`, `get_person` o `get_family`. La cobertura se limita a personas,
nombres, familias, hechos y lugares vinculados a hechos: las notas, fuentes, citas, multimedia,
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

Un agente ACP configurado en **Ajustes → Proveedor de IA** usa el mismo mecanismo: Dóru inicia esta entrada Node MCP con `ELECTRON_RUN_AS_NODE=1` y se la pasa al agente, de modo que obtiene todo el conjunto de herramientas por MCP. Consulta [Proveedores de IA y modelos](ai-providers.md) para la configuración ACP.
