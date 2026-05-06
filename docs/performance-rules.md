# Aura Breaker — Regra de performance no caminho quente

Caminho quente = qualquer componente sempre montado durante a arena
principal: `GameScreen`, `GameHud`, `AuraCharacter`, `EnemyPanel`,
`FloatingTextLayer`, `ObjectivePanel`, `TechniqueBar`, `TechniqueDock`,
`AutoClickButton`, `PixiAuraStage`.

## Proibido

- ❌ `framer-motion` com `repeat: Infinity` ou animações sem fim conhecido.
- ❌ `<AnimatePresence>` envolvendo texto/efeito criado a cada clique
  (damage text, ki burst, ripple, sparks).
- ❌ Screen shake / hit-stop via `useState` ou `useAnimation` no React.
- ❌ Qualquer `data-projection-id` (assinatura do framer-motion) na
  arena em estado idle. Verificar com:
  `document.querySelectorAll('[data-projection-id]').length === 0`.
- ❌ `setInterval` com período < 500ms só para atualizar UI cosmética
  (preferir CSS transition + tick 1Hz quando o número exibido muda).
- ❌ `motion.button` com apenas `whileHover`/`whileTap` — usar
  `hover:scale-X active:scale-Y` do Tailwind.
- ❌ `useEffect` com dependências que mudam por frame; subscriber de
  Zustand que rerenderiza o componente inteiro a cada tick do store.

## Preferir

- ✅ `@keyframes` CSS com `transform`/`opacity` (GPU compositor).
- ✅ Variáveis CSS (`--pulse-dur`, `--accent-color`) para parametrizar.
- ✅ `transition: width 250ms ease` para barras (HP, cooldown, timer).
- ✅ `requestAnimationFrame` imperativo via ref para shake/hit-stop.
- ✅ Pooling no Pixi para partículas/shockwaves/lightnings.
- ✅ Hooks com seletor fino (`useShallow`) e `process.env.NODE_ENV` para
  custo zero em produção (ex.: `useRenderCounter`).
- ✅ `disableXxx` flags em `perfRuntime.ts` que cortam trabalho de
  verdade (não só esconder visual).

## Onde framer-motion AINDA é OK

- Modais discretos: `PassiveChoiceModal`, `TransformationModal`,
  `UpgradePanel`, `AuraForgePanel`, `PrestigePanel`, `ProgressionTabs`
  (transição de aba), `TechniqueTooltip` (hover discreto).
- Cutscenes: `PrestigeCutscene`, `FormTransformationCinematic`,
  `TransformationProgress`.
- Componentes que entram/saem ≤ 1×/segundo e duram < 1s.

## Auto-quality detector

`PixiAuraStage.maybeAdjustAuto` usa `min(pageFps, pixiFps)` —
o FPS REAL da página vem do `requestAnimationFrame` do
`perfRuntime.startPageFpsSampler()`. Pixi.ticker.FPS isolado pode
reportar 60 com a página engasgando.

Thresholds com hysteresis ≥ 6 FPS:

| de → para     | down (FPS <) | up (FPS >) |
| ------------- | ------------ | ---------- |
| high ↔ balanced | 45         | 58         |
| balanced ↔ reduced | 32      | 52         |
| reduced ↔ off | 22           | 36 (sai)   |

Decisão a cada ≥ 4s e zera amostras após cada chamada.

## Como medir

```js
// No console do Chrome:
window.__auraPerf.getStats()        // FPS, render counts, contagens
window.__auraPerf.getFlags()        // estado das 7 flags
window.__auraPerf.setFlag(key, true)
window.__auraPerf.toggle(key)
window.__auraPerf.resetRenderCounts()
```

Overlay: `localStorage.aura.debug.fps = "true"`, F8 toggle, F9 colapsa.
