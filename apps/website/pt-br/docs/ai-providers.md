---
source-hash: 49dce4f19334
---

# Provedores e modelos de IA

O provedor de IA é configurado em **Configurações → Provedor de IA** (ícone de
engrenagem na barra de atividades ou `⌘,` / `Ctrl+,`). O Dóru suporta cinco
provedores: **Dóru AI**, **Ollama**, **LM Studio**, **Personalizado
(compatível com OpenAI)** e **Agente ACP**. Cada provedor mantém sua própria
configuração salva (modelo, URL base, raciocínio, chave ou comando ACP), então
trocar de provedor restaura a configuração anterior. Uma dica aparece quando o
provedor ativo ainda não está configurado.

## Dóru AI

**Dóru AI** é o provedor padrão em uma instalação nova. Ele roda inteiramente no
seu computador, sem conta e sem conexão com a internet depois que o modelo é
baixado.

- O modelo é o Qwen3.5-9B (Q4_K_M GGUF, cerca de 6 GB, Apache-2.0 — veja o
  [cartão do modelo](https://huggingface.co/Qwen/Qwen3.5-9B)). Ele fica
  armazenado no diretório de dados do aplicativo, em `models/`.
- O Dóru AI precisa de pelo menos 16 GB de RAM. Em uma máquina abaixo disso, o
  botão **Baixar** fica desabilitado e uma dica explica o motivo.
- Pressione **Baixar** uma vez para obter o modelo. O download mostra o progresso
  e pode ser cancelado; ele continua de onde parou quando você o inicia
  novamente. O arquivo concluído é verificado em relação ao tamanho e ao hash
  SHA-256 fixados.
- Quando o modelo está instalado, a seção oferece **Remover modelo**; quando um
  modelo atualizado está disponível, oferece **Atualizar**.
- O Dóru executa um mecanismo local incluído que escuta apenas em `127.0.0.1` e
  mantém desligado o modo de pensamento do modelo. O modelo é recarregado no
  primeiro uso.

## Ollama e LM Studio

Esses provedores conversam com um servidor local que você mesmo executa. Não é
necessária uma chave de API.

| Provedor  | URL base padrão                  |
| --------- | -------------------------------- |
| Ollama    | `http://localhost:11434/v1`      |
| LM Studio | `http://localhost:1234/v1`       |

Abra o servidor primeiro e depois escolha o provedor. A lista de modelos é
buscada no provedor; pressione **Buscar modelos do provedor** se ela ainda não
tiver carregado. Escolha um **Modelo** no menu suspenso. Se um modelo salvo não
estiver mais na lista buscada, ele é substituído pelo primeiro modelo disponível;
uma busca falha mantém o modelo salvo.

## Personalizado (compatível com OpenAI)

Para qualquer endpoint compatível com OpenAI:

1. Insira a **URL base** dele.
2. Opcionalmente cole uma **Chave de API** e pressione **Salvar chave**. Uma
   chave salva aparece como **Salvo neste computador**; **Remover chave** a
   remove.
3. Pressione **Buscar modelos do provedor** e escolha um **Modelo**.
4. Quando um modelo for escolhido, defina **Raciocínio** se o modelo suportar e
   use **Testar conexão** para verificar o endpoint.

## Agente ACP

Um **agente ACP** fala o Agent Client Protocol. Escolha o provedor, insira o
**Comando do agente** e opcionalmente os **Argumentos** (separados por espaços;
eles são divididos nos espaços, então edite `settings.json` diretamente se um
argumento contiver espaços). Não há modelo, URL base, chave de API, raciocínio ou
teste de conexão para ACP.

O Dóru inicia o agente com a pasta do projeto como diretório de trabalho e passa
a árvore a ele por meio do próprio servidor MCP do Dóru. Os pedidos de permissão
do agente são permitidos automaticamente. **Parar** encerra o processo do agente.
Erros como um comando ausente, um tempo esgotado no handshake ou uma conexão
fechada são mostrados no chat; verifique o comando e os argumentos em
Configurações. As edições ACP rodam em um processo auxiliar separado e não podem
ser desfeitas pela janela do desktop.

## Modelos, raciocínio e chaves

- **Raciocínio** aparece quando um modelo é escolhido. As opções são Padrão,
  Nenhum, Mínimo, Baixo, Médio, Alto, Muito alto e Máximo; apenas os níveis
  suportados pelo modelo são aplicados, e um nível salvo não suportado recorre ao
  padrão do provedor. ACP não tem controle de raciocínio.
- **Testar conexão** envia uma pequena solicitação ao provedor e mostra
  **Conectado** ou o erro.
- Chaves de API nunca aparecem em `settings.json`. Elas são armazenadas em
  `secrets.json` no diretório de dados do aplicativo com modo `0600` como JSON
  simples (não criptografado, não no chaveiro do sistema), indexadas pelo id do
  provedor. Limpar a última chave remove o arquivo. A chave nunca é mostrada
  novamente depois de salva.
- O formato subjacente do arquivo e todos os campos estão documentados em
  [Arquivos de configuração](configuration.md).
