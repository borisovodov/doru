---
source-hash: 8b74e0c82d63
---

# Ajustes

Abre **Ajustes** con el icono de engranaje en la parte inferior de la barra de
actividades o con `⌘,` (`Ctrl+,` en Linux y Windows). Se abre como una pestaña
con cuatro secciones en una sola página desplazable.

## Proveedor de IA

Elige el **Proveedor** activo y configúralo. Los proveedores disponibles son
Dóru AI, Ollama, LM Studio, Personalizado (compatible con OpenAI) y Agente ACP.
La sección cambia según el proveedor seleccionado — por ejemplo, Dóru AI muestra
los controles de descarga del modelo, los proveedores locales muestran el punto
de conexión, la clave, la lista de modelos, el razonamiento y la prueba de
conexión, y ACP muestra el comando y los argumentos. Ver
[Proveedores y modelos de IA](ai-providers.md) para el flujo de configuración de
cada proveedor.

## Tema

La lista desplegable **Tema** lista los temas incluidos y los del usuario. Al
elegir uno se aplica de inmediato y se escribe en `settings.json`; la apariencia
del sistema operativo decide entre la paleta oscura y la clara. **Abrir carpeta
de temas** abre la carpeta donde viven los archivos de tema del usuario. Ver
[Temas](themes.md).

## Diagnóstico

**Abrir archivo de registro** abre `doru.log` en el directorio de datos de la app
(creándolo si aún no se ha registrado nada). El registro rota a los 5 MB a
`doru.old.log`. Ver [Archivos de configuración](configuration.md) para los
niveles de registro y las variables de entorno.

## Acerca de

Muestra la versión de la app y un botón **Avisos de terceros**, que abre una
pestaña con las licencias de los paquetes de código abierto incluidos.

## Otros ajustes

No hay un ajuste en la app para el idioma (la interfaz sigue al sistema
operativo), la apariencia oscura/clara (la apariencia del sistema decide) ni las
actualizaciones (las actualizaciones vienen de tu gestor de paquetes). Los
cambios hechos en Ajustes se escriben en `settings.json`; el archivo también se
puede editar a mano y se recoge en vivo. Ver
[Archivos de configuración](configuration.md) para la referencia completa.
