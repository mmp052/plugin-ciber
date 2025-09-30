# AntiRastreamento - Extensão de Navegador

## 📋 Descrição

**AntiRastreamento** é uma extensão de navegador avançada desenvolvida para fornecer proteção máxima contra rastreamento online, fingerprinting, hijacking e outras técnicas invasivas de coleta de dados.

## 📊 Sistema de Pontuação

O **Score de Privacidade** é calculado com base nas ameaças detectadas:

| Evento | Pontos |
|--------|--------|
| Cookie de terceiro detectado | +1 |
| Rastreador bloqueado | +2 |
| Sincronismo de cookie | +2 |
| Fingerprinting detectado | +3 |
| Hijacking detectado | +5 |

### Níveis de Privacidade

- **0-10 pontos**: ✅ Excelente (Verde)
- **11-30 pontos**: ℹ️ Bom (Azul)
- **31-60 pontos**: ⚠️ Moderado (Laranja)
- **60+ pontos**: 🚨 Alto Risco (Vermelho)

## 🚀 Instalação

### Firefox

1. Abra o Firefox
2. Digite `about:debugging` na barra de endereços
3. Clique em "Este Firefox"
4. Clique em "Carregar extensão temporária"
5. Selecione o arquivo `manifest.json` do projeto

### Chrome/Edge

1. Abra `chrome://extensions/`
2. Ative o "Modo do desenvolvedor"
3. Clique em "Carregar sem compactação"
4. Selecione a pasta do projeto

## 📁 Estrutura do Projeto

```
plugin-ciber/
├── manifest.json          # Configuração da extensão
├── background.js          # Script de background (lógica principal)
├── content.js            # Script de conteúdo (proteções na página)
├── popup.html            # Interface do usuário
├── popup.css             # Estilos da interface
├── popup.js              # Lógica da interface
├── icon.png              # Ícone da extensão (criar)
├── README.md             # Esta documentação
└── teste-hijack.html     # Página de teste
```

## 🔧 Como Usar

### 1. Visualizar Estatísticas
- Clique no ícone da extensão na barra de ferramentas
- Visualize o score de privacidade e estatísticas em tempo real

### 2. Configurar Proteções
- Use os toggles para ativar/desativar proteções específicas:
  - Bloqueio de cookies de terceiros
  - Proteção anti-fingerprint
  - Proteção anti-hijacking
  - Notificações

### 3. Gerenciar Whitelist
- Digite um domínio no campo de whitelist
- Clique em "Adicionar" para permitir o domínio
- Clique no "×" para remover da whitelist

### 4. Exportar Relatório
- Clique em "📥 Exportar Relatório"
- Um arquivo JSON será baixado com todas as estatísticas

### 5. Limpar Dados
- "🗑️ Limpar Dados": Remove todas as estatísticas
- "🔄 Reset Score": Reseta apenas o score de privacidade

## Técnicas de Proteção

### Anti-Fingerprinting

1. **Canvas Fingerprinting**
   - Adiciona ruído aleatório aos dados extraídos via `toDataURL()`
   - Modifica pixels em `getImageData()`

2. **WebGL Fingerprinting**
   - Retorna valores genéricos para vendor/renderer
   - Mascara informações do GPU

3. **AudioContext Fingerprinting**
   - Adiciona ruído às frequências de áudio
   - Dificulta identificação única

4. **Font Fingerprinting**
   - Altera dimensões de texto sutilmente
   - Detecta elementos ocultos de medição

5. **Hardware Fingerprinting**
   - Retorna valores genéricos para CPU cores
   - Mascara memória do dispositivo

6. **Battery API**
   - Adiciona ruído aos níveis de bateria
   - Previne tracking por status de energia

7. **Plugins Enumeration**
   - Retorna lista vazia de plugins
   - Impede identificação por extensões

8. **Timing Attacks**
   - Reduz precisão de `performance.now()`
   - Dificulta side-channel attacks

### Anti-Hijacking

1. **setAttribute Protection**
   - Bloqueia injeção de event handlers (`onclick`, `onload`, etc.)

2. **addEventListener Monitoring**
   - Detecta listeners com código suspeito (eval, innerHTML, etc.)

3. **Location Protection**
   - Previne redirecionamentos maliciosos
   - Permite apenas URLs do mesmo domínio

4. **DOM Monitoring**
   - Detecta iframes de terceiros
   - Identifica scripts inline perigosos

## 🧪 Testes

Use o arquivo `teste-hijack.html` para verificar a detecção de hijacking:

```bash
# Abra o arquivo no navegador com a extensão ativada
# Verifique os logs no console e no popup da extensão
```

## Contribuindo

Este é um projeto acadêmico desenvolvido para demonstrar conceitos avançados de segurança e privacidade web.

## Licença

Projeto desenvolvido para fins educacionais - Avaliação Intermediária de Cibersegurança.

## 👨‍💻 Autor

Desenvolvido como parte da Avaliação Intermediária - Mateus Moreira Pereira

---

**⚠️ Nota**: Esta extensão foi desenvolvida para fins educacionais e demonstração de conceitos de segurança web. Para uso em produção, recomenda-se testes extensivos e auditorias de segurança.
