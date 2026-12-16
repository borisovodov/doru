---
source-hash: 8b74e0c82d63
---

# Configurações

Abra **Configurações** com o ícone de engrenagem na parte inferior da barra de
atividades ou com `⌘,` (`Ctrl+,` no Linux e no Windows). Ela abre como uma aba
com quatro seções em uma única página rolável.

## Provedor de IA

Escolha o **Provedor** ativo e configure-o. Os provedores disponíveis são Dóru
AI, Ollama, LM Studio, Personalizado (compatível com OpenAI) e Agente ACP. A seção
muda com o provedor selecionado — por exemplo, Dóru AI mostra os controles de
download do modelo, provedores locais mostram o endpoint, a chave, a lista de
modelos, o raciocínio e o teste de conexão, e ACP mostra o comando e os
argumentos. Veja [Provedores e modelos de IA](ai-providers.md) para o fluxo de
configuração de cada provedor.

## Tema

O menu suspenso **Tema** lista os temas integrados e do usuário. Escolher um o
aplica imediatamente e o grava em `settings.json`; a aparência do sistema
operacional decide entre a paleta escura e a clara. **Abrir pasta de temas** abre
a pasta onde vivem os arquivos de tema do usuário. Veja [Temas](themes.md).

## Diagnóstico

**Abrir arquivo de log** abre `doru.log` do diretório de dados do aplicativo
(criando-o se nada tiver sido registrado ainda). O log é rotacionado em 5 MB para
`doru.old.log`. Veja [Arquivos de configuração](configuration.md) para níveis de
log e variáveis de ambiente.

## Sobre

Mostra a versão do aplicativo e um botão **Avisos de terceiros**, que abre uma aba
com as licenças dos pacotes de código aberto incluídos.

## Outras configurações

Não há configuração dentro do aplicativo para idioma (a interface segue o sistema
operacional), aparência escura/clara (a aparência do sistema operacional decide)
ou atualizações (as atualizações vêm do seu gerenciador de pacotes). As alterações
feitas em Configurações são gravadas em `settings.json`; o arquivo também pode
ser editado à mão e é detectado ao vivo. Veja
[Arquivos de configuração](configuration.md) para a referência completa.
