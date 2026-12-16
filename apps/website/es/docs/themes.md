---
source-hash: 06873577631b
---

# Temas

La interfaz se define mediante propiedades personalizadas de CSS aplicadas a
nivel de la app — un tema nunca es por proyecto. Elige un tema en **Ajustes →
Tema** o define `"theme"` en `settings.json` (ver
[Archivos de configuración](configuration.md)). La apariencia del sistema
operativo es la única autoridad para el modo oscuro o claro: un archivo de tema
contiene ambas paletas, y Dóru cambia al instante cuando el sistema cambia de
apariencia.

## Temas integrados

Cada tema incluido tiene una paleta oscura y una clara:

| Id del tema | Nombre visible |
| --- | --- |
| `doru` | Dóru (predeterminado) |
| `one-dark` | One Dark |
| `github` | GitHub |
| `solarized` | Solarized |
| `gruvbox` | Gruvbox |
| `catppuccin` | Catppuccin |
| `ayu` | Ayu |
| `rose-pine` | Rosé Pine |
| `everforest` | Everforest |

La paleta Dóru predeterminada sigue al icono de la app: un verde bosque profundo
con tonos de papel cálidos. La paleta oscura apila superficies desde un lienzo
casi negro con tinte verde hasta un chrome más claro y elementos emergentes; la
paleta clara usa papel cálido y crema.

## Temas personalizados

Coloca un archivo `<id>.json` en la carpeta `themes` dentro del directorio de
datos de la app (el mismo lugar donde vive `settings.json`; usa **Abrir carpeta
de temas** en Ajustes para abrirla). Luego selecciónalo en **Ajustes → Tema** o
escribe `"theme": "<id>"` en `settings.json`. Un tema de usuario con el mismo id
que un tema incluido lo anula.

Los archivos de tema se vigilan: añadir, editar o eliminar un archivo se aplica
sin reiniciar la app, y la lista de temas en Ajustes se actualiza. Un archivo
malformado o que no coincida con el esquema se omite y se oculta de la lista, con
una advertencia escrita en el registro.

Un archivo de tema es JSON simple (sin comentarios):

```json
{
  "$schema": "https://doru.family/theme.json",
  "name": "My theme",
  "dark": {
    "bg-canvas": "#0f1311",
    "bg-chrome": "#161a17",
    "fg": "#c7cdc8",
    "accent": "#63a37f",
    "ring": "0 0 0 0.5px rgba(255, 255, 255, 0.14)"
  },
  "light": {
    "bg-canvas": "#fdfcf9",
    "bg-chrome": "#f2efe7",
    "fg": "#1f2621",
    "accent": "#3f7355",
    "ring": "0 0 0 0.5px rgba(0, 0, 0, 0.12)"
  }
}
```

El nombre del archivo (sin `.json`) es el id del tema; `name` es el nombre
visible y si falta se usa el id. `dark` y `light` son objetos que asignan una
clave de paleta a cualquier valor CSS; cada clave se convierte en una propiedad
personalizada `--doru-<key>`. Las claves que omites conservan su valor base.
Añade la línea `$schema` para obtener autocompletado y validación en los editores
que entienden JSON Schema. Los temas incluidos son de solo lectura y viven en
los recursos de la app.

## Variables de paleta

| Variable | Significado |
| --- | --- |
| `bg-canvas` | fondo del editor y franja de pestañas |
| `bg-chrome` | barra de actividades, barras laterales, superficie de paneles flotantes |
| `bg-chrome-active` | pestaña activa y superficies activas del chrome |
| `bg-raised` | tarjetas, chips, la entrada del chat |
| `bg-popover` | menús y selectores |
| `bg-input` | botones, campos de entrada, selectores |
| `fg` | texto principal |
| `fg-muted` | texto atenuado |
| `fg-faint` | texto tenue |
| `border` | líneas finas |
| `border-strong` | bordes más marcados |
| `accent` | color de acento (verde bosque/salvia) |
| `accent-hover` | acento al pasar el ratón |
| `accent-active` | acento pulsado |
| `on-accent` | texto sobre el fondo de acento |
| `accent-alpha` | acento translúcido (chips, burbujas del chat) |
| `overlay-hover` | superposición al pasar el ratón |
| `overlay-pressed` | superposición pulsada |
| `success` | color del estado de éxito |
| `warning` | color del estado de advertencia |
| `danger` | color del estado de peligro |
| `info` | color del estado de información |
| `ring` | anillo de elevación de 0,5 px (un valor box-shadow) |

Los mismos nombres de clave pueden anular otros tokens `--doru-*` que tienen
valores predeterminados integrados: geometría (`radius-sm` / `radius-md` /
`radius-lg` = 4 / 6 / 8 px, `control-height` = 28 px, `panel-gutter` = 4 px,
`panel-radius` = 8 px), tokens de espaciado, `focus` (por defecto `accent`) y los
tintes de las líneas genealógicas `line-paternal` y `line-maternal`.
