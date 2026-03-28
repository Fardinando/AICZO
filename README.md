# 🧟 AICZO — AI Controller for Zombie Operations

Biblioteca JavaScript para conectar os zumbis do seu jogo ao servidor de IA, em **1 ou 2 linhas de código**.

---

## 📦 Instalação (via jsDelivr — sem npm)

Cole no seu `.html`:
```html
<script src="https://cdn.jsdelivr.net/gh/SEU-USUARIO/AICZO@main/AICZO.js"></script>
```
> Substitua `SEU-USUARIO` pelo seu usuário do GitHub.

---

## ⚙️ Configuração

Chame uma vez antes de usar, no início do seu jogo:

```javascript
// Servidor local (WSL2 no seu PC)
AICZO.configure({ serverUrl: "http://localhost:5000" });

// Servidor online (deploy na nuvem)
AICZO.configure({ serverUrl: "https://meu-servidor.com" });

// Todas as opções
AICZO.configure({
  serverUrl: "http://localhost:5000", // URL do servidor
  debug: true,                        // Logs no console (padrão: true)
  timeout: 3000,                      // Timeout em ms (padrão: 3000)
});
```

---

## 🚀 Uso

```javascript
// O zumbi pergunta ao cérebro o que fazer
const acao = await AICZO.request({
  zombie: { id: "z1", x: 150, y: 200 },
  player: { x: 320, y: 410 },
});

// O que o servidor retorna:
// acao.action          → "attack" | "flee" | "patrol" | "wait"
// acao.direction       → "up" | "down" | "left" | "right"
// acao.predictedPlayer → { x: 340, y: 430 }  ← onde o player vai estar
```

---

## 🎮 Exemplo real no jogo

```javascript
// No loop principal do zumbi
async function updateZombie(zombie) {
  const acao = await AICZO.request({
    zombie: { id: zombie.id, x: zombie.x, y: zombie.y },
    player: { x: player.x, y: player.y },
  });

  if (acao.action === "attack") zombie.attack();
  if (acao.action === "flee")   zombie.moveDirection(acao.direction);
  if (acao.action === "patrol") zombie.patrol();
  if (acao.action === "wait")   zombie.idle();

  // Usando a predição do player para se antecipar
  zombie.setTarget(acao.predictedPlayer);
}
```

---

## 🧠 Vários zumbis ao mesmo tempo

```javascript
// Todos os zumbis consultam o cérebro em paralelo (sem travar o jogo)
const promises = zombies.map(z => AICZO.request({
  zombie: { id: z.id, x: z.x, y: z.y },
  player: { x: player.x, y: player.y },
}));

const acoes = await Promise.all(promises);

acoes.forEach((acao, i) => {
  zombies[i].applyAction(acao);
});
```

---

## 🔌 O que o servidor deve retornar

Seu servidor (FastAPI / Python) deve responder com este JSON:

```json
{
  "action": "attack",
  "direction": "left",
  "predictedPlayer": { "x": 340, "y": 430 }
}
```

**Endpoint esperado:** `POST /zombie/action`  
**Body recebido pelo servidor:**
```json
{
  "zombie": { "id": "z1", "x": 150, "y": 200 },
  "player": { "x": 320, "y": 410 },
  "predictedPlayer": { "x": 340, "y": 430 }
}
```
> A biblioteca já calcula e envia a predição do player para ajudar o servidor!

---

## ⚡ Fallback automático (servidor offline)

Se o servidor cair ou demorar mais que o timeout, **o zumbi foge automaticamente do jogador** — o jogo nunca trava.

```
Servidor offline → AICZO ativa fallback → zumbi foge na direção oposta ao player
```

---

## 📋 Referência da API

### `AICZO.configure(opcoes)`
| Opção | Tipo | Padrão | Descrição |
|---|---|---|---|
| `serverUrl` | string | `"http://localhost:5000"` | URL do servidor de IA |
| `debug` | boolean | `true` | Logs no console do navegador |
| `timeout` | number | `3000` | Timeout em ms antes do fallback |

### `AICZO.request(pedido)` → `Promise<Acao>`
| Campo do pedido | Tipo | Descrição |
|---|---|---|
| `pedido.zombie.id` | string | ID único do zumbi |
| `pedido.zombie.x` | number | Posição X do zumbi |
| `pedido.zombie.y` | number | Posição Y do zumbi |
| `pedido.player.x` | number | Posição X do player |
| `pedido.player.y` | number | Posição Y do player |

| Retorno | Tipo | Valores |
|---|---|---|
| `acao.action` | string | `"attack"`, `"flee"`, `"patrol"`, `"wait"` |
| `acao.direction` | string | `"up"`, `"down"`, `"left"`, `"right"` |
| `acao.predictedPlayer` | object | `{ x, y }` — próxima posição prevista do player |
