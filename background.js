console.log("Extensão AntiRastreamento (A+) carregada!");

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

// Lista de rastreadores conhecidos
const trackerDomains = [
  'google-analytics.com',
  'doubleclick.net',
  'facebook.com',
  'google.com/analytics',
  'scorecardresearch.com',
  'adservice.google',
  'googlesyndication.com',
  'amazon-adsystem.com',
  'adnxs.com',
  'rubiconproject.com',
  'facebook.net'
];

// Carregar configurações ao iniciar
browser.storage.local.get(['settings', 'stats']).then((result) => {
  if (result.settings) {
    settings = { ...settings, ...result.settings };
  }
  if (result.stats) {
    stats = { ...stats, ...result.stats };
  }
});

// Salvar stats periodicamente
setInterval(() => {
  browser.storage.local.set({ stats });
}, 5000);

// Detectar e bloquear conexões de terceiros
browser.webRequest.onBeforeRequest.addListener(
  (details) => {
    const url = new URL(details.url);
    const hostname = url.hostname;
    
    // Verificar se está na whitelist
    if (isWhitelisted(hostname)) {
      return {};
    }
    
    // Verificar se é rastreador conhecido
    if (isTracker(hostname)) {
      console.log("🚫 Bloqueando rastreador:", hostname);
      
      updateDomainCount(hostname);
      stats.connectionsBlocked++;
      stats.score += 2;
      
      addLog(`Rastreador bloqueado: ${hostname}`, 'danger');
      
      if (settings.enableNotifications) {
        showNotification("Rastreador Bloqueado", `${hostname} foi bloqueado`);
      }
      
      saveStats();
      notifyPopup();
      
      return { cancel: true };
    }
    
    // Log de conexão suspeita
    if (details.type === 'script' || details.type === 'xmlhttprequest') {
      updateDomainCount(hostname);
      addLog(`Conexão detectada: ${hostname}`, 'info');
    }
    
    return {};
  },
  { urls: ["<all_urls>"] },
  ["blocking"]
);

// Classificar e bloquear cookies
browser.cookies.onChanged.addListener(async (changeInfo) => {
  if (!changeInfo.removed && changeInfo.cookie) {
    const cookie = changeInfo.cookie;
    
    // Verificar whitelist
    if (isWhitelisted(cookie.domain)) {
      return;
    }
    
    // Obter tab ativo
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (tabs.length === 0) return;
    
    const tab = tabs[0];
    if (!tab.url) return;
    
    const tabDomain = new URL(tab.url).hostname;
    const cookieDomain = cookie.domain.replace(/^\./, '');
    
    // Detectar cookie de terceira parte
    if (!tabDomain.includes(cookieDomain) && !cookieDomain.includes(tabDomain)) {
      console.log("🍪 Cookie de terceira parte detectado:", cookie.name, "de", cookie.domain);
      
      // Bloquear se configurado
      if (settings.blockThirdParty) {
        try {
          await browser.cookies.remove({
            url: `http${cookie.secure ? 's' : ''}://${cookie.domain}${cookie.path}`,
            name: cookie.name
          });
          
          stats.cookiesBlocked++;
          stats.score += 1;
          updateDomainCount(cookie.domain);
          
          addLog(`Cookie de terceiro bloqueado: ${cookie.name}`, 'warning');
          saveStats();
          notifyPopup();
        } catch (error) {
          console.error("Erro ao remover cookie:", error);
        }
      } else {
        stats.score += 1;
      }
    }
  }
});

// Detectar sincronismo de cookies
let cookieMap = {};
browser.cookies.onChanged.addListener((changeInfo) => {
  const cookie = changeInfo.cookie;
  
  if (!cookieMap[cookie.name]) {
    cookieMap[cookie.name] = new Set();
  }
  cookieMap[cookie.name].add(cookie.domain);
  
  if (cookieMap[cookie.name].size > 1) {
    console.warn("⚠️ Sincronismo de cookie detectado:", cookie.name);
    stats.score += 2;
    addLog(`Sincronismo detectado: ${cookie.name}`, 'warning');
    saveStats();
  }
});

// Listener de mensagens do content script e popup
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'fingerprintDetected':
      if (settings.blockFingerprint) {
        stats.fingerprintsBlocked++;
        stats.score += 3;
        addLog('Tentativa de fingerprinting bloqueada', 'danger');
        
        if (settings.enableNotifications) {
          showNotification("Fingerprinting Bloqueado", "Uma tentativa de impressão digital foi bloqueada");
        }
        
        saveStats();
        notifyPopup();
      }
      break;
      
    case 'hijackDetected':
      if (settings.blockHijack) {
        stats.hijacksDetected++;
        stats.score += 5;
        addLog(`Tentativa de hijacking bloqueada: ${message.type}`, 'danger');
        
        if (settings.enableNotifications) {
          showNotification("Hijacking Bloqueado!", `Tentativa de ${message.type} foi bloqueada`);
        }
        
        saveStats();
        notifyPopup();
      }
      break;
      
    case 'getStats':
      sendResponse({ stats });
      break;
      
    case 'clearStats':
      stats = {
        score: 0,
        cookiesBlocked: 0,
        connectionsBlocked: 0,
        fingerprintsBlocked: 0,
        hijacksDetected: 0,
        domains: {},
        logs: []
      };
      saveStats();
      sendResponse({ success: true });
      break;
      
    case 'resetScore':
      stats.score = 0;
      saveStats();
      sendResponse({ success: true });
      break;
      
    case 'updateSettings':
      settings = message.settings;
      browser.storage.local.set({ settings });
      sendResponse({ success: true });
      break;
      
    default:
      sendResponse({ error: 'Unknown action' });
  }
  
  return true; // Mantém o canal aberto para resposta assíncrona
});

// Funções auxiliares
function isWhitelisted(domain) {
  return settings.whitelist.some(whitelistedDomain => 
    domain.includes(whitelistedDomain) || whitelistedDomain.includes(domain)
  );
}

function isTracker(hostname) {
  return trackerDomains.some(tracker => hostname.includes(tracker));
}

function updateDomainCount(domain) {
  if (!stats.domains[domain]) {
    stats.domains[domain] = 0;
  }
  stats.domains[domain]++;
}

function addLog(message, type = 'info') {
  const time = new Date().toLocaleTimeString('pt-BR');
  stats.logs = stats.logs || [];
  stats.logs.push({ time, message, type });
  
  if (stats.logs.length > 100) {
    stats.logs = stats.logs.slice(-100);
  }
}

function saveStats() {
  browser.storage.local.set({ stats });
}

function notifyPopup() {
  browser.runtime.sendMessage({ action: 'statsUpdated' }).catch(() => {
    // Popup pode não estar aberto
  });
}

function showNotification(title, message) {
  browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('icon.png'),
    title: title,
    message: message
  }).catch(() => {
    // Fallback se notificações não estiverem disponíveis
    console.log(`📢 ${title}: ${message}`);
  });
}

// Atualizar score com base na aba atual
browser.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url) {
    try {
      const cookies = await browser.cookies.getAll({ url: tab.url });
      const domainoPrincipal = new URL(tab.url).hostname;
      
      let thirdPartyCookies = 0;
      cookies.forEach(c => {
        const cookieDomain = c.domain.replace(/^\./, '');
        if (!domainoPrincipal.includes(cookieDomain) && !cookieDomain.includes(domainoPrincipal)) {
          thirdPartyCookies++;
        }
      });
      
      if (thirdPartyCookies > 0) {
        addLog(`${thirdPartyCookies} cookies de terceiros detectados em ${domainoPrincipal}`, 'info');
      }
    } catch (error) {
      console.error("Erro ao analisar cookies:", error);
    }
  }
});