/**
 * AICZO - AI Controller for Zombie Operations
 * Biblioteca para conectar zumbis ao servidor de IA
 * GitHub: seu-usuario/AICZO
 * 
 * Uso:
 *   AICZO.configure({ serverUrl: "http://localhost:5000" });
 *   const acao = await AICZO.request({ zombie: {id:"z1", x:100, y:200}, player: {x:300, y:400} });
 */

const AICZO = (() => {

  // ─── Configuração padrão ───────────────────────────────────────────────────
  const _config = {
    serverUrl: "http://localhost:5000",
    debug: true,
    timeout: 3000,
  };

  // ─── Histórico de posições do player (por zumbi) para predição ────────────
  const _playerHistory = {};

  // ─── Log helper ───────────────────────────────────────────────────────────
  function _log(...args) {
    if (_config.debug) {
      console.log("%c[AICZO]", "color: #00ff88; font-weight: bold;", ...args);
    }
  }

  function _warn(...args) {
    if (_config.debug) {
      console.warn("%c[AICZO]", "color: #ffaa00; font-weight: bold;", ...args);
    }
  }

  // ─── Predição do próximo lugar do player ──────────────────────────────────
  function _predictNextPosition(zombieId, currentPlayer) {
    const key = zombieId || "default";

    if (!_playerHistory[key]) {
      _playerHistory[key] = [];
    }

    const history = _playerHistory[key];
    history.push({ x: currentPlayer.x, y: currentPlayer.y, t: Date.now() });

    // Guarda só os últimos 5 frames
    if (history.length > 5) history.shift();

    // Precisa de pelo menos 2 pontos para prever
    if (history.length < 2) return { x: currentPlayer.x, y: currentPlayer.y };

    const last = history[history.length - 1];
    const prev = history[history.length - 2];

    // Velocidade atual
    const vx = last.x - prev.x;
    const vy = last.y - prev.y;

    // Média dos últimos movimentos (mais estável)
    let avgVx = vx, avgVy = vy;
    if (history.length >= 3) {
      const older = history[history.length - 3];
      avgVx = (vx + (prev.x - older.x)) / 2;
      avgVy = (vy + (prev.y - older.y)) / 2;
    }

    return {
      x: Math.round(last.x + avgVx),
      y: Math.round(last.y + avgVy),
    };
  }

  // ─── Calcula direção de fuga (fallback) ───────────────────────────────────
  function _fallback(pedido) {
    const dx = pedido.zombie.x - pedido.player.x;
    const dy = pedido.zombie.y - pedido.player.y;

    const direction = Math.abs(dx) > Math.abs(dy)
      ? (dx > 0 ? "right" : "left")
      : (dy > 0 ? "down" : "up");

    const predicted = _predictNextPosition(
      pedido.zombie.id || "default",
      pedido.player
    );

    _warn("Servidor offline → Fallback ativado: zumbi fugindo!", {
      action: "flee", direction, predictedPlayer: predicted
    });

    return { action: "flee", direction, predictedPlayer: predicted };
  }

  // ─── Função principal ─────────────────────────────────────────────────────
  /**
   * AICZO.request(pedido)
   * 
   * @param {Object} pedido
   * @param {Object} pedido.zombie     - { id: string, x: number, y: number }
   * @param {Object} pedido.player     - { x: number, y: number }
   * 
   * @returns {Promise<Object>}        - { action, direction, predictedPlayer }
   *   action:          "attack" | "flee" | "patrol" | "wait"
   *   direction:       "up" | "down" | "left" | "right"
   *   predictedPlayer: { x, y }
   */
  async function request(pedido) {

    // Validação básica
    if (!pedido?.zombie || !pedido?.player) {
      _warn("Pedido inválido! Esperado: { zombie: {id,x,y}, player: {x,y} }", pedido);
      return _fallback(pedido || { zombie: { x: 0, y: 0 }, player: { x: 0, y: 0 } });
    }

    // Calcula predição local para mandar junto ao servidor
    const predictedPlayer = _predictNextPosition(
      pedido.zombie.id || "default",
      pedido.player
    );

    const payload = {
      zombie: pedido.zombie,
      player: pedido.player,
      predictedPlayer,
    };

    _log(`[Zumbi ${pedido.zombie.id ?? "?"}] Enviando pedido →`, payload);

    // Timeout manual com AbortController
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), _config.timeout);

    try {
      const response = await fetch(`${_config.serverUrl}/zombie/action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`Servidor retornou HTTP ${response.status}`);
      }

      const data = await response.json();
      _log(`[Zumbi ${pedido.zombie.id ?? "?"}] Resposta recebida ←`, data);
      return data;

    } catch (err) {
      clearTimeout(timeoutId);

      if (err.name === "AbortError") {
        _warn(`[Zumbi ${pedido.zombie.id ?? "?"}] Timeout (${_config.timeout}ms) → Fallback`);
      } else {
        _warn(`[Zumbi ${pedido.zombie.id ?? "?"}] Erro: ${err.message} → Fallback`);
      }

      return _fallback(pedido);
    }
  }

  // ─── Configuração ─────────────────────────────────────────────────────────
  /**
   * AICZO.configure(opcoes)
   * 
   * @param {Object} opcoes
   * @param {string}  [opcoes.serverUrl]  - URL do servidor (local ou online)
   * @param {boolean} [opcoes.debug]      - Ativa/desativa logs no console
   * @param {number}  [opcoes.timeout]    - Tempo limite em ms (padrão: 3000)
   */
  function configure(opcoes = {}) {
    if (opcoes.serverUrl !== undefined)  _config.serverUrl = opcoes.serverUrl;
    if (opcoes.debug     !== undefined)  _config.debug     = opcoes.debug;
    if (opcoes.timeout   !== undefined)  _config.timeout   = opcoes.timeout;
    _log("Configurado com sucesso →", { ..._config });
  }

  // ─── Expose ───────────────────────────────────────────────────────────────
  return { request, configure };

})();
