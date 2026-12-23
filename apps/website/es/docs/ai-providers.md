---
source-hash: 49dce4f19334
---

# Proveedores y modelos de IA

El proveedor de IA se configura en **Ajustes → Proveedor de IA** (icono de
engranaje en la barra de actividades o `⌘,` / `Ctrl+,`). Dóru admite cinco
proveedores: **Dóru AI**, **Ollama**, **LM Studio**, **Personalizado (compatible
con OpenAI)** y **Agente ACP**. Cada proveedor guarda su propia configuración
(modelo, URL base, razonamiento, clave o comando ACP), así que cambiar de
proveedor restaura la configuración anterior. Aparece una pista cuando el
proveedor activo aún no está configurado.

## Dóru AI

**Dóru AI** es el proveedor predeterminado en una instalación nueva. Funciona
enteramente en tu ordenador, sin cuenta y sin conexión a internet una vez
descargado el modelo.

- El modelo es Qwen3.5-9B (Q4_K_M GGUF, unos 6 GB, Apache-2.0 — ver la
  [tarjeta del modelo](https://huggingface.co/Qwen/Qwen3.5-9B)). Se guarda en el
  directorio de datos de la app bajo `models/`.
- Dóru AI necesita al menos 16 GB de RAM. En una máquina por debajo de eso, el
  botón **Descargar** está desactivado y una pista explica por qué.
- Pulsa **Descargar** una vez para obtener el modelo. La descarga muestra su
  progreso y se puede cancelar; se reanuda donde se detuvo cuando la vuelves a
  iniciar. El archivo completado se verifica contra su tamaño y hash SHA-256
  fijados.
- Cuando el modelo está instalado, la sección ofrece **Eliminar modelo**; cuando
  hay un modelo actualizado disponible, ofrece **Actualizar**.
- Dóru ejecuta un motor local incluido que escucha solo en `127.0.0.1` y fuerza
  el modo de pensamiento del modelo a desactivado. El modelo se vuelve a cargar
  en el primer uso.

## Ollama y LM Studio

Estos proveedores hablan con un servidor local que ejecutas tú mismo. No se
necesita clave API.

| Proveedor | URL base predeterminada |
| --- | --- |
| Ollama | `http://localhost:11434/v1` |
| LM Studio | `http://localhost:1234/v1` |

Abre primero el servidor y luego elige el proveedor. La lista de modelos se
obtiene del proveedor; pulsa **Obtener modelos del proveedor** si aún no se ha
cargado. Elige un **Modelo** en la lista desplegable. Si un modelo guardado ya
no está en la lista obtenida, se reemplaza por el primer modelo disponible; una
obtención fallida conserva el modelo guardado.

## Personalizado (compatible con OpenAI)

Para cualquier punto de conexión compatible con OpenAI:

1. Introduce su **URL base**.
2. Opcionalmente pega una **Clave de API** y pulsa **Guardar clave**. Una clave
   guardada se muestra como **Guardado en este equipo**; **Eliminar clave** la
   elimina.
3. Pulsa **Obtener modelos del proveedor** y elige un **Modelo**.
4. Cuando se elige un modelo, define **Razonamiento** si el modelo lo admite y
   usa **Probar conexión** para comprobar el punto de conexión.

## Agente ACP

Un **Agente ACP** habla el Agent Client Protocol. Elige el proveedor, introduce
el **Comando del agente** y opcionalmente los **Argumentos** (separados por
espacios; se dividen por espacios, así que edita `settings.json` directamente si
un argumento contiene espacios). No hay modelo, URL base, clave API,
razonamiento ni prueba de conexión para ACP.

Dóru inicia el agente con la carpeta del proyecto como su directorio de trabajo y
le pasa el árbol a través del servidor MCP propio de Dóru. Las peticiones de
permiso del agente se permiten automáticamente. **Detener** mata el proceso del
agente. Los errores como un comando ausente, un tiempo de espera agotado en el
saludo o una conexión cerrada se muestran en el chat; revisa el comando y los
argumentos en Ajustes. Las ediciones ACP se ejecutan en un proceso auxiliar
separado y no se pueden deshacer desde la ventana de escritorio.

## Modelos, razonamiento y claves

- **Razonamiento** aparece una vez elegido un modelo. Las opciones son
  Predeterminado, Ninguno, Mínimo, Bajo, Medio, Alto, Muy alto y Máximo; solo se
  aplican los niveles que admite el modelo, y un nivel guardado no admitido
  recae en el valor predeterminado del proveedor. ACP no tiene control de
  razonamiento.
- **Probar conexión** envía una petición diminuta al proveedor y muestra
  **Conectado** o el error.
- Las claves API nunca aparecen en `settings.json`. Se guardan en `secrets.json`
  en el directorio de datos de la app con el modo `0600` como JSON simple (ni
  cifradas ni en el llavero del sistema operativo), indexadas por id de
  proveedor. Eliminar la última clave elimina el archivo. La clave nunca se
  vuelve a mostrar tras guardarla.
- El formato de archivo subyacente y todos los campos están documentados en
  [Archivos de configuración](configuration.md).
