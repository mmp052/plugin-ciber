console.log("Content script AntiRastreamento (A+) iniciado!");

// Detectar armazenamento local
let storageInfo = {
  local: Object.keys(localStorage).length,
  session: Object.keys(sessionStorage).length
};
console.log("📦 Storage detectado:", storageInfo);

// ========== PROTEÇÃO ANTI-HIJACKING ==========

// Hook em setAttribute - detecta injeção de event handlers maliciosos
const originalSetAttribute = Element.prototype.setAttribute;
Element.prototype.setAttribute = function(name, value) {
  if (name && name.toLowerCase().startsWith("on")) {
    console.warn("⚠️ Possível hijacking via setAttribute:", name, value);
    
    // Notificar background
    browser.runtime.sendMessage({
      action: 'hijackDetected',
      type: 'setAttribute',
      detail: { name, value }
    });
    
    // Bloquear a atribuição maliciosa
    return;
  }
  return originalSetAttribute.apply(this, arguments);
};

// Hook em addEventListener - detecta event listeners suspeitos
const originalAddEventListener = EventTarget.prototype.addEventListener;
const suspiciousEvents = new Set();
EventTarget.prototype.addEventListener = function(type, listener, options) {
  // Detectar padrões suspeitos
  if (type && typeof listener === 'function') {
    const listenerStr = listener.toString();
    
    // Padrões suspeitos
    const suspiciousPatterns = [
      /eval\s*\(/,
      /document\.write\s*\(/,
      /innerHTML\s*=/,
      /location\.href\s*=/,
      /window\.location/,
      /setTimeout\s*\(\s*["']/,
      /setInterval\s*\(\s*["']/
    ];
    
    const isSuspicious = suspiciousPatterns.some(pattern => pattern.test(listenerStr));
    
    if (isSuspicious && !suspiciousEvents.has(listenerStr)) {
      console.warn("⚠️ Event listener suspeito detectado:", type, listenerStr.substring(0, 100));
      suspiciousEvents.add(listenerStr);
      
      browser.runtime.sendMessage({
        action: 'hijackDetected',
        type: 'addEventListener',
        detail: { type, suspicious: true }
      });
    }
  }
  
  return originalAddEventListener.apply(this, arguments);
};

// Proteção contra redirecionamento malicioso
const originalLocationSetter = Object.getOwnPropertyDescriptor(window, 'location').set;
Object.defineProperty(window, 'location', {
  set: function(value) {
    console.warn("⚠️ Tentativa de redirecionamento detectada:", value);
    
    browser.runtime.sendMessage({
      action: 'hijackDetected',
      type: 'locationRedirect',
      detail: { target: value }
    });
    
    // Permitir apenas se for do mesmo domínio
    const currentDomain = window.location.hostname;
    try {
      const newUrl = new URL(value, window.location.href);
      if (newUrl.hostname !== currentDomain) {
        console.warn("🚫 Redirecionamento bloqueado para:", value);
        return;
      }
    } catch (e) {
      // URL inválida, bloquear
      return;
    }
    
    return originalLocationSetter.call(window, value);
  },
  get: function() {
    return window.location;
  }
});

// ========== PROTEÇÃO ANTI-FINGERPRINTING ==========

// 1. Canvas Fingerprint Protection
const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
const origGetImageData = CanvasRenderingContext2D.prototype.getImageData;

HTMLCanvasElement.prototype.toDataURL = function() {
  console.warn("🎨 Canvas fingerprint detectado via toDataURL!");
  
  browser.runtime.sendMessage({
    action: 'fingerprintDetected',
    type: 'canvas-toDataURL'
  });
  
  // Adicionar ruído aleatório aos dados
  const result = origToDataURL.apply(this, arguments);
  return addCanvasNoise(result);
};

CanvasRenderingContext2D.prototype.getImageData = function() {
  console.warn("🎨 Canvas fingerprint detectado via getImageData!");
  
  browser.runtime.sendMessage({
    action: 'fingerprintDetected',
    type: 'canvas-getImageData'
  });
  
  const imageData = origGetImageData.apply(this, arguments);
  
  // Adicionar ruído mínimo aos pixels
  for (let i = 0; i < imageData.data.length; i += 4) {
    if (Math.random() < 0.1) {
      imageData.data[i] += Math.random() < 0.5 ? -1 : 1;
    }
  }
  
  return imageData;
};

function addCanvasNoise(dataURL) {
  // Adicionar caracteres aleatórios ao final
  const noise = Math.random().toString(36).substring(7);
  return dataURL + '/*' + noise + '*/';
}

// 2. WebGL Fingerprint Protection
const origGetParameter = WebGLRenderingContext.prototype.getParameter;
WebGLRenderingContext.prototype.getParameter = function(parameter) {
  console.warn("🎮 WebGL fingerprint detectado:", parameter);
  
  browser.runtime.sendMessage({
    action: 'fingerprintDetected',
    type: 'webgl'
  });
  
  // Retornar valores genéricos para parâmetros de fingerprinting
  const fingerprintParams = [
    this.VENDOR,
    this.RENDERER,
    this.SHADING_LANGUAGE_VERSION,
    this.VERSION
  ];
  
  if (fingerprintParams.includes(parameter)) {
    return 'Generic WebGL Renderer';
  }
  
  return origGetParameter.apply(this, arguments);
};

// 3. AudioContext Fingerprint Protection
if (window.AudioContext || window.webkitAudioContext) {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const origCreateOscillator = AudioContextClass.prototype.createOscillator;
  
  AudioContextClass.prototype.createOscillator = function() {
    console.warn("🔊 AudioContext fingerprint detectado!");
    
    browser.runtime.sendMessage({
      action: 'fingerprintDetected',
      type: 'audio'
    });
    
    const oscillator = origCreateOscillator.apply(this, arguments);
    
    // Adicionar ruído à frequência
    const origFrequency = oscillator.frequency.value;
    oscillator.frequency.value = origFrequency + (Math.random() - 0.5) * 0.0001;
    
    return oscillator;
  };
}

// 4. Font Fingerprint Protection
const origOffsetWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth').get;
const origOffsetHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight').get;

Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
  get: function() {
    const value = origOffsetWidth.call(this);
    
    // Detectar tentativas de font fingerprinting
    if (this.style && this.style.fontFamily && this.textContent) {
      const isFingerprintAttempt = this.style.position === 'absolute' && 
                                   this.style.visibility === 'hidden';
      
      if (isFingerprintAttempt) {
        console.warn("📝 Font fingerprint detectado!");
        browser.runtime.sendMessage({
          action: 'fingerprintDetected',
          type: 'font'
        });
        
        // Adicionar ruído ao tamanho
        return value + (Math.random() < 0.5 ? -0.1 : 0.1);
      }
    }
    
    return value;
  }
});

// 5. Screen/Browser Fingerprint Protection
Object.defineProperty(navigator, 'hardwareConcurrency', {
  get: function() {
    console.warn("💻 Hardware fingerprint detectado!");
    browser.runtime.sendMessage({
      action: 'fingerprintDetected',
      type: 'hardware'
    });
    return 4; // Valor genérico
  }
});

Object.defineProperty(navigator, 'deviceMemory', {
  get: function() {
    browser.runtime.sendMessage({
      action: 'fingerprintDetected',
      type: 'memory'
    });
    return 8; // Valor genérico
  }
});

// 6. Battery API Fingerprint Protection
if (navigator.getBattery) {
  const origGetBattery = navigator.getBattery;
  navigator.getBattery = function() {
    console.warn("🔋 Battery fingerprint detectado!");
    browser.runtime.sendMessage({
      action: 'fingerprintDetected',
      type: 'battery'
    });
    
    return origGetBattery.apply(this, arguments).then(battery => {
      // Adicionar ruído aos valores
      const proxy = new Proxy(battery, {
        get: function(target, prop) {
          if (prop === 'level') {
            return Math.min(1, target.level + (Math.random() - 0.5) * 0.05);
          }
          return target[prop];
        }
      });
      return proxy;
    });
  };
}

// ========== PROTEÇÃO ADICIONAL ==========

// Detectar tentativas de acesso a plugins
Object.defineProperty(navigator, 'plugins', {
  get: function() {
    browser.runtime.sendMessage({
      action: 'fingerprintDetected',
      type: 'plugins'
    });
    return []; // Retornar array vazio
  }
});

// Proteção contra timing attacks
const origPerformanceNow = Performance.prototype.now;
Performance.prototype.now = function() {
  // Reduzir precisão do timestamp
  return Math.round(origPerformanceNow.apply(this, arguments) / 100) * 100;
};

// Monitor de mutações suspeitas no DOM
const observer = new MutationObserver((mutations) => {
  mutations.forEach((mutation) => {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeType === 1) { // Element node
        // Detectar iframes suspeitos
        if (node.tagName === 'IFRAME' && node.src) {
          const iframeDomain = new URL(node.src).hostname;
          const currentDomain = window.location.hostname;
          
          if (iframeDomain !== currentDomain) {
            console.warn("⚠️ Iframe de terceiro detectado:", iframeDomain);
          }
        }
        
        // Detectar scripts inline suspeitos
        if (node.tagName === 'SCRIPT' && !node.src && node.textContent) {
          const suspiciousKeywords = ['eval', 'atob', 'fromCharCode', 'unescape'];
          const hasSuspiciousContent = suspiciousKeywords.some(keyword => 
            node.textContent.includes(keyword)
          );
          
          if (hasSuspiciousContent) {
            console.warn("⚠️ Script inline suspeito detectado!");
            browser.runtime.sendMessage({
              action: 'hijackDetected',
              type: 'suspiciousScript',
              detail: { keywords: suspiciousKeywords }
            });
          }
        }
      }
    });
  });
});

// Iniciar observação
observer.observe(document.documentElement, {
  childList: true,
  subtree: true
});

console.log("✅ Proteções anti-rastreamento ativadas!");