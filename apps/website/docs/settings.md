# Settings

Open **Settings** with the gear icon at the bottom of the activity bar or
with `⌘,` (`Ctrl+,` on Linux and Windows). It opens as a tab with four
sections on one scrolling page.

## AI Provider

Choose the active **Provider** and configure it. The available providers are
Dóru AI, Ollama, LM Studio, Custom (OpenAI-compatible), and ACP agent. The
section changes with the selected provider — for example, Dóru AI shows the
model download controls, local providers show the endpoint, key, model list,
reasoning, and connection test, and ACP shows the command and arguments. See
[AI providers and models](ai-providers.md) for the setup flow of each
provider.

## Theme

The **Theme** dropdown lists the bundled and user themes. Choosing one
applies it immediately and writes it to `settings.json`; the operating system
appearance decides between the dark and light palette. **Open themes folder**
opens the folder where user theme files live. See [Themes](themes.md).

## Diagnostics

**Open log file** opens `doru.log` from the app data directory (creating it
if nothing has been logged yet). The log rotates at 5 MB to `doru.old.log`.
See [Configuration files](configuration.md) for log levels and environment
variables.

## About

Shows the app version and a **Third-party notices** button, which opens a tab
with the licenses of the bundled open-source packages.

## Other settings

There is no in-app setting for language (the interface follows the operating
system), dark/light appearance (the OS appearance decides), or updates
(updates come from your package manager). Changes made in Settings are written
to `settings.json`; the file can also be edited by hand and is picked up live.
See [Configuration files](configuration.md) for the full reference.
