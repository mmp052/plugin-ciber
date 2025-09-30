// Estado global
let stats = {
  score: 0,
  cookiesBlocked: 0,
  connectionsBlocked: 0,
  fingerprintsBlocked: 0,
  hijacksDetected: 0,
  domains: {},
  logs: []
};

let settings = {
  blockThirdParty: true,
  blockFingerprint: true,
  blockHijack: true,
  enableNotifications: true,
  whitelist: []
};

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
  await loadSettings();
  await loadStats();
  setupEventListeners();
  updateUI();
  startAutoRefresh();
});

// Carregar configurações
async function loadSettings() {
  try {
    const result = await browser.storage.local.get(['settings']);
    if (result.settings) {
      settings = { ...settings, ...result.settings };
    }
    applySettings();
  } catch (error) {
    console.error('Erro ao carregar configurações:', error);
  }
}

// Salvar configurações
async function saveSettings() {
  try {
    await browser.storage.local.set({ settings });
    await browser.runtime.sendMessage({ 
      action: 'updateSettings', 
      settings 
    });
  } catch (error) {
    console.error('Erro ao salvar configurações:', error);
  }
}

// Aplicar configurações na UI
function applySettings() {
  document.getElementById('blockThirdParty').checked = settings.blockThirdParty;
  document.getElementById('blockFingerprint').checked = settings.blockFingerprint;
  document.getElementById('blockHijack').checked = settings.blockHijack;
  document.getElementById('enableNotifications').checked = settings.enableNotifications;
  updateWhitelistUI();
}

// Carregar estatísticas do background
async function loadStats() {
  try {
    const response = await browser.runtime.sendMessage({ action: 'getStats' });
    if (response && response.stats) {
      stats = response.stats;
    }
  } catch (error) {
    console.error('Erro ao carregar stats:', error);
  }
}

// Configurar event listeners
function setupEventListeners() {
  // Toggles
  document.getElementById('blockThirdParty').addEventListener('change', (e) => {
    settings.blockThirdParty = e.target.checked;
    saveSettings();
    addLog('Bloqueio de cookies de terceiros ' + (e.target.checked ? 'ativado' : 'desativado'), 'success');
  });

  document.getElementById('blockFingerprint').addEventListener('change', (e) => {
    settings.blockFingerprint = e.target.checked;
    saveSettings();
    addLog('Proteção anti-fingerprint ' + (e.target.checked ? 'ativada' : 'desativada'), 'success');
  });

  document.getElementById('blockHijack').addEventListener('change', (e) => {
    settings.blockHijack = e.target.checked;
    saveSettings();
    addLog('Proteção anti-hijacking ' + (e.target.checked ? 'ativada' : 'desativada'), 'success');
  });

  document.getElementById('enableNotifications').addEventListener('change', (e) => {
    settings.enableNotifications = e.target.checked;
    saveSettings();
  });

  // Whitelist
  document.getElementById('addWhitelist').addEventListener('click', addToWhitelist);
  document.getElementById('whitelistInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addToWhitelist();
  });

  // Ações
  document.getElementById('exportData').addEventListener('click', exportReport);
  document.getElementById('clearData').addEventListener('click', clearAllData);
  document.getElementById('resetScore').addEventListener('click', resetScore);
}

// Adicionar à whitelist
function addToWhitelist() {
  const input = document.getElementById('whitelistInput');
  const domain = input.value.trim().toLowerCase();
  
  if (domain && !settings.whitelist.includes(domain)) {
    settings.whitelist.push(domain);
    saveSettings();
    updateWhitelistUI();
    addLog(`Domínio ${domain} adicionado à whitelist`, 'success');
    input.value = '';
  }
}

// Remover da whitelist
function removeFromWhitelist(domain) {
  settings.whitelist = settings.whitelist.filter(d => d !== domain);
  saveSettings();
  updateWhitelistUI();
  addLog(`Domínio ${domain} removido da whitelist`, 'warning');
}

// Atualizar UI da whitelist
function updateWhitelistUI() {
  const container = document.getElementById('whitelistItems');
  
  if (settings.whitelist.length === 0) {
    container.innerHTML = '<p class="no-data">Nenhum domínio na whitelist</p>';
    return;
  }
  
  container.innerHTML = settings.whitelist.map(domain => `
    <span class="whitelist-tag">
      ${domain}
      <span class="remove" data-domain="${domain}">×</span>
    </span>
  `).join('');
  
  // Event listeners para remoção
  container.querySelectorAll('.remove').forEach(btn => {
    btn.addEventListener('click', (e) => {
      removeFromWhitelist(e.target.dataset.domain);
    });
  });
}

// Atualizar toda a UI
function updateUI() {
  // Score
  document.getElementById('scoreValue').textContent = stats.score || 0;
  updatePrivacyLevel();
  
  // Estatísticas
  document.getElementById('cookiesCount').textContent = stats.cookiesBlocked || 0;
  document.getElementById('connectionsCount').textContent = stats.connectionsBlocked || 0;
  document.getElementById('fingerprintCount').textContent = stats.fingerprintsBlocked || 0;
  document.getElementById('hijackCount').textContent = stats.hijacksDetected || 0;
  
  // Domínios
  updateDomainsUI();
  
  // Logs
  updateLogsUI();
}

// Atualizar nível de privacidade
function updatePrivacyLevel() {
  const levelElement = document.getElementById('privacyLevel');
  const score = stats.score || 0;
  
  let level, color;
  if (score < 10) {
    level = 'Excelente';
    color = '#4caf50';
  } else if (score < 30) {
    level = 'Bom';
    color = '#4facfe';
  } else if (score < 60) {
    level = 'Moderado';
    color = '#ffa726';
  } else {
    level = 'Alto Risco';
    color = '#f5576c';
  }
  
  levelElement.innerHTML = `<span class="level-text">Nível: ${level}</span>`;
  levelElement.style.background = color;
}

// Atualizar UI de domínios
function updateDomainsUI() {
  const container = document.getElementById('domainsList');
  const domains = Object.entries(stats.domains || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  
  if (domains.length === 0) {
    container.innerHTML = '<p class="no-data">Nenhum rastreador detectado ainda...</p>';
    return;
  }
  
  container.innerHTML = domains.map(([domain, count]) => `
    <div class="domain-item">
      <span class="domain-name">${domain}</span>
      <span class="domain-count">${count}</span>
    </div>
  `).join('');
}

// Atualizar UI de logs
function updateLogsUI() {
  const container = document.getElementById('logsContainer');
  const logs = (stats.logs || []).slice(-10).reverse();
  
  if (logs.length === 0) {
    container.innerHTML = '<p class="no-data">Nenhuma atividade registrada</p>';
    return;
  }
  
  container.innerHTML = logs.map(log => `
    <div class="log-entry log-${log.type || 'info'}">
      <span class="log-time">${log.time}</span>
      <span class="log-message">${log.message}</span>
    </div>
  `).join('');
}

// Adicionar log
function addLog(message, type = 'info') {
  const time = new Date().toLocaleTimeString('pt-BR');
  stats.logs = stats.logs || [];
  stats.logs.push({ time, message, type });
  
  if (stats.logs.length > 100) {
    stats.logs = stats.logs.slice(-100);
  }
  
  updateLogsUI();
}

// Exportar relatório
async function exportReport() {
  const report = {
    timestamp: new Date().toISOString(),
    score: stats.score,
    statistics: {
      cookiesBlocked: stats.cookiesBlocked,
      connectionsBlocked: stats.connectionsBlocked,
      fingerprintsBlocked: stats.fingerprintsBlocked,
      hijacksDetected: stats.hijacksDetected
    },
    domains: stats.domains,
    settings: settings,
    logs: stats.logs
  };
  
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = `antirastreamento-report-${Date.now()}.json`;
  a.click();
  
  URL.revokeObjectURL(url);
  addLog('Relatório exportado com sucesso', 'success');
}

// Limpar todos os dados
async function clearAllData() {
  if (confirm('Tem certeza que deseja limpar todos os dados?')) {
    try {
      await browser.runtime.sendMessage({ action: 'clearStats' });
      stats = {
        score: 0,
        cookiesBlocked: 0,
        connectionsBlocked: 0,
        fingerprintsBlocked: 0,
        hijacksDetected: 0,
        domains: {},
        logs: []
      };
      updateUI();
      addLog('Todos os dados foram limpos', 'warning');
    } catch (error) {
      console.error('Erro ao limpar dados:', error);
    }
  }
}

// Reset do score
async function resetScore() {
  if (confirm('Resetar apenas o score de privacidade?')) {
    try {
      await browser.runtime.sendMessage({ action: 'resetScore' });
      stats.score = 0;
      updateUI();
      addLog('Score resetado', 'info');
    } catch (error) {
      console.error('Erro ao resetar score:', error);
    }
  }
}

// Auto-refresh
function startAutoRefresh() {
  setInterval(async () => {
    await loadStats();
    updateUI();
  }, 2000); // Atualiza a cada 2 segundos
}

// Listener para mensagens do background
browser.runtime.onMessage.addListener((message) => {
  if (message.action === 'statsUpdated') {
    loadStats().then(() => updateUI());
  }
});
