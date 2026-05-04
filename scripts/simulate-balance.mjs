#!/usr/bin/env node
// ============================================================
// AURA BREAK — Phase 2.3.4
// Simulação de progressão para validar balanceamento.
// Roda com: npm run simulate:balance
//
// Comparativos:
//  • 3 perfis de clique (Casual / Médio / Agressivo)
//  • 3 estratégias de Forja (Boss / Farm / Técnica)
//  • 3 cenários: run virgem, após 1ª Ruptura, após 2ª Ruptura
// ============================================================

const BOSS_INTERVAL = 10;

// ---- HP curve (mesmas constantes de src/data/enemies.ts) ----
const NORMAL_HP_BASE = 20;
const PHASE1 = 10;
const PHASE2 = 30;
function computeNormalHp(t) {
  if (t <= PHASE1) return Math.floor(NORMAL_HP_BASE * Math.pow(1.28, t));
  const at1 = NORMAL_HP_BASE * Math.pow(1.28, PHASE1);
  if (t <= PHASE2) return Math.floor(at1 * Math.pow(1.30, t - PHASE1));
  const at2 = at1 * Math.pow(1.30, PHASE2 - PHASE1);
  return Math.floor(at2 * Math.pow(1.30, t - PHASE2));
}
function computeNormalKi(t) {
  if (t <= PHASE1) return Math.floor(15 * Math.pow(1.28, t));
  const at1 = 15 * Math.pow(1.28, PHASE1);
  if (t <= PHASE2) return Math.floor(at1 * Math.pow(1.34, t - PHASE1));
  const at2 = at1 * Math.pow(1.34, PHASE2 - PHASE1);
  return Math.floor(at2 * Math.pow(1.42, t - PHASE2));
}
function miniBossHpMult(n) {
  if (n <= 1) return 3.5;
  if (n === 2) return 4.5;
  if (n === 3) return 5.0;
  if (n === 4) return 5.5;
  if (n === 5) return 6.0;
  if (n === 6) return 6.5;
  return 7.0;
}
function miniBossTimerS(n) {
  if (n <= 2) return 45;
  if (n === 3) return 40;
  if (n <= 5) return 35;
  return 30;
}
function miniBossKiMult(n) {
  if (n <= 1) return 12;
  if (n === 2) return 14;
  if (n === 3) return 16;
  return 18;
}

// ---- Forms ----
const FORMS = [
  { id: 'mortal',          mult: 1,  req: { totalKi: 0, enemies: 0 } },
  { id: 'desperto',        mult: 5,  req: { totalKi: 500, enemies: 10 } },
  { id: 'ascendente_azul', mult: 50, req: { totalKi: 5000, enemies: 25, bosses: 2, essence: 1 } },
];

// ---- Upgrades ----
const UPGRADES = [
  { id: 'punho',    type: 'kiClick',  base: 10,  mult: 1.42, value: 1 },
  { id: 'breath',   type: 'kiSec',    base: 30,  mult: 1.55, value: 1 },
  { id: 'impacto',  type: 'clickDmg', base: 40,  mult: 1.55, value: 3 },
  { id: 'instinto', type: 'autoDmg',  base: 60,  mult: 1.6,  value: 2 },
  { id: 'fluxo',    type: 'crit',     base: 120, mult: 1.7,  value: 0.05, max: 12 },
];
function upCost(u, lvl) { return Math.floor(u.base * Math.pow(u.mult, lvl)); }

// ---- Forja (espelha src/data/auraForge.ts) ----
const FORGE_DEFS = {
  pulso_inicial:        { base: 2,  growth: 1.45, max: 10 },
  eco_de_combate:       { base: 3,  growth: 1.55, max: 10 },
  ruptura_temporal:     { base: 4,  growth: 1.7,  max: 5  },
  afinidade_essencial:  { base: 3,  growth: 1.5,  max: 5  },
  dominio_de_tecnicas:  { base: 4,  growth: 1.6,  max: 7  },
  quebra_de_defesa:     { base: 3,  growth: 1.5,  max: 5  },
  mente_autonoma:       { base: 200, growth: 1.0, max: 1  },
};
function forgeCost(id, lvl) {
  const d = FORGE_DEFS[id];
  if (!d || lvl >= d.max) return Infinity;
  return Math.max(1, Math.floor(d.base * Math.pow(d.growth, lvl)));
}
function forgeMods(levels) {
  const L = (id) => levels[id] ?? 0;
  return {
    initialKi:        L('pulso_inicial') * 100,
    bossDamageMult:   1 + L('eco_de_combate') * 0.08,
    bossTimerExtra:   L('ruptura_temporal') * 3,           // segundos a mais em mini-boss
    essenceChanceAdd: L('afinidade_essencial') * 0.05,
    cooldownReduce:   Math.min(0.30, L('dominio_de_tecnicas') * 0.04),
    enemyHpReduce:    Math.min(0.15, L('quebra_de_defesa') * 0.03),
    autoClickRate:    L('mente_autonoma') > 0 ? 2 : 0,
  };
}
// Estratégias: ordem de prioridade de compra.
const STRATEGIES = {
  boss:    ['eco_de_combate', 'ruptura_temporal', 'quebra_de_defesa', 'pulso_inicial', 'afinidade_essencial'],
  farm:    ['pulso_inicial', 'afinidade_essencial', 'quebra_de_defesa', 'eco_de_combate'],
  tecnica: ['dominio_de_tecnicas', 'pulso_inicial', 'eco_de_combate', 'afinidade_essencial'],
};
function buyForgeWith(fragments, strategy, existing = {}) {
  const levels = { ...existing };
  let frags = fragments;
  let safety = 200;
  while (safety-- > 0) {
    let bought = false;
    for (const id of strategy) {
      const lvl = levels[id] ?? 0;
      const c = forgeCost(id, lvl);
      if (c <= frags) {
        frags -= c;
        levels[id] = lvl + 1;
        bought = true;
        break;
      }
    }
    if (!bought) break;
  }
  return { levels, leftover: frags };
}

// ---- Sim ----
function generateEnemy(tier, mods) {
  const isBoss = tier > 0 && tier % BOSS_INTERVAL === 0;
  const hpReduce = mods?.enemyHpReduce ?? 0;
  if (isBoss) {
    const n = Math.max(1, Math.floor(tier / BOSS_INTERVAL));
    const baseHp = Math.floor(computeNormalHp(tier) * miniBossHpMult(n));
    const hp = Math.floor(baseHp * (1 - hpReduce));
    const kiR = Math.floor(computeNormalKi(tier) * miniBossKiMult(n));
    const timerS = miniBossTimerS(n) + (mods?.bossTimerExtra ?? 0);
    return { tier, isBoss: true, n, hp, maxHp: hp, kiR, timerS };
  }
  const baseHp = computeNormalHp(tier);
  const hp = Math.floor(baseHp * (1 - hpReduce));
  return { tier, isBoss: false, hp, maxHp: hp, kiR: computeNormalKi(tier) };
}

function fmt(n) { return n.toLocaleString('pt-BR'); }
function fmtTime(s) {
  if (s == null) return '—';
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}m${String(r).padStart(2, '0')}s`;
}

function simulate({
  clicksPerSecond = 4,
  label = 'medio',
  forge = {},
  durationSec = 60 * 60 * 1.5, // 90 min
} = {}) {
  const mods = forgeMods(forge);
  let ki = mods.initialKi, totalKi = mods.initialKi;
  let enemies = 0, bosses = 0, essence = 0;
  let formIdx = 0;
  const ups = UPGRADES.map((u) => ({ ...u, lvl: 0 }));
  let enemy = generateEnemy(0, mods);
  let bossElapsed = 0;
  const milestones = {};

  // CPS efetivo soma o auto-click (Mente Autônoma) ao input humano.
  const effectiveCps = clicksPerSecond + mods.autoClickRate;

  const TICK = 0.5;
  const totalTicks = Math.floor(durationSec / TICK);
  for (let i = 0; i < totalTicks; i++) {
    const t = i * TICK;
    const form = FORMS[formIdx];
    const sum = (type) => ups.reduce((a, u) => (u.type === type ? a + u.value * u.lvl : a), 0);
    const baseClick = (1 + sum('clickDmg')) * form.mult;
    const baseAuto = sum('autoDmg') * form.mult;
    const baseKiClick = (1 + sum('kiClick')) * form.mult;
    const baseKiSec = sum('kiSec') * form.mult;
    const critChance = Math.min(0.95, 0.05 + sum('crit'));
    const critMult = 2;
    const expectedClickDmg = baseClick * (1 - critChance + critChance * critMult);

    const comboFactor = 1.25;
    let dps = expectedClickDmg * effectiveCps * comboFactor + baseAuto;
    if (enemy.isBoss) dps *= mods.bossDamageMult;
    const kiPerSecRate = baseKiClick * effectiveCps + baseKiSec;

    enemy.hp -= dps * TICK;
    ki += kiPerSecRate * TICK;
    totalKi += kiPerSecRate * TICK;

    if (enemy.isBoss) bossElapsed += TICK;

    if (enemy.hp <= 0) {
      const inTime = !enemy.isBoss || bossElapsed <= enemy.timerS;
      let reward = enemy.isBoss ? Math.floor(enemy.kiR * 1.75) : enemy.kiR;
      if (enemy.isBoss && inTime) reward = Math.floor(reward * 1.5);
      ki += reward;
      totalKi += reward;
      enemies += 1;
      if (enemy.isBoss) {
        bosses += 1;
        if (inTime) {
          // 1ª garantida; demais: 50% base + bônus da Forja (cap 95%)
          const baseChance = 0.5 + mods.essenceChanceAdd;
          if (bosses === 1 || Math.random() < Math.min(0.95, baseChance)) essence += 1;
        }
        if (bosses === 1 && !milestones.firstBossWin) milestones.firstBossWin = t;
      }
      enemy = generateEnemy(enemies, mods);
      bossElapsed = 0;
    } else if (enemy.isBoss && bossElapsed > enemy.timerS) {
      enemy = generateEnemy(enemy.tier + 1, mods);
      bossElapsed = 0;
      milestones.firstBossEscape = milestones.firstBossEscape ?? t;
    }

    // compra mais barato disponível
    let bought = true;
    while (bought) {
      bought = false;
      let best = null;
      for (const u of ups) {
        if (u.max != null && u.lvl >= u.max) continue;
        const c = upCost(u, u.lvl);
        if (c > ki) continue;
        if (!best || c < best.c) best = { u, c };
      }
      if (best) {
        ki -= best.c;
        best.u.lvl += 1;
        bought = true;
        if (!milestones.firstUpgrade) milestones.firstUpgrade = t;
      }
    }

    // Transformações
    if (formIdx === 0 && totalKi >= 500 && enemies >= 10) {
      formIdx = 1;
      milestones.desperto = t;
    }
    if (
      formIdx === 1 &&
      totalKi >= 5000 &&
      enemies >= 25 &&
      bosses >= 2 &&
      essence >= 1
    ) {
      const refTier = Math.max(BOSS_INTERVAL, Math.floor(enemy.tier / BOSS_INTERVAL) * BOSS_INTERVAL);
      const n = Math.max(1, Math.floor(refTier / BOSS_INTERVAL));
      const guardianHp = Math.floor(computeNormalHp(refTier) * miniBossHpMult(n) * 3.5 * (1 - mods.enemyHpReduce));
      const burstAvail = expectedClickDmg * 12 + expectedClickDmg * 25;
      const total60s = dps * 60 + burstAvail;
      if (total60s >= guardianHp) {
        formIdx = 2;
        milestones.azul = t;
      }
    }

    // Prestige proxy: Ki>=25k, bosses>=3, essence>=2, form>=azul
    if (
      !milestones.prestige &&
      totalKi >= 25000 &&
      bosses >= 3 &&
      essence >= 2 &&
      formIdx >= 2
    ) {
      milestones.prestige = t;
    }
  }

  // Estimativa de Fragmentos ganhos nesta run (fórmula simplificada do gameMath):
  // ~ floor(log10(totalKi+1) * 1.5) mas limitado por tempo de jogo.
  // Aqui apenas estimamos fragmentos como função do progresso atingido.
  const fragsGained = milestones.prestige
    ? Math.max(2, Math.floor(Math.log10(totalKi + 1) * 1.5))
    : 0;

  return { milestones, totalKi, enemies, bosses, essence, formIdx, fragsGained };
}

// ============================================================
// Execução
// ============================================================
console.log('═══════════════════════════════════════════════════════');
console.log('  AURA BREAK — Simulação de Balanceamento (Phase 2.3.4)');
console.log('═══════════════════════════════════════════════════════');
console.log('Curvas:');
console.log('  Tier 0 HP:', fmt(computeNormalHp(0)),
  '| Tier 5:', fmt(computeNormalHp(5)),
  '| Tier 10:', fmt(computeNormalHp(10)));
console.log('  Tier 20:', fmt(computeNormalHp(20)),
  '| Tier 30:', fmt(computeNormalHp(30)));
console.log('Mini-bosses (HP / Timer):');
for (let n = 1; n <= 5; n++) {
  const tier = n * BOSS_INTERVAL;
  const hp = Math.floor(computeNormalHp(tier) * miniBossHpMult(n));
  console.log(`  #${n} (tier ${tier}): ${fmt(hp)} HP, ${miniBossTimerS(n)}s timer`);
}
console.log('───────────────────────────────────────────────────────');
console.log('\n■ Bloco 1: Run virgem (sem Forja) — 90 min');
console.log('───────────────────────────────────────────────────────');
const profiles = [
  { clicksPerSecond: 3, label: 'Casual (3 cps)' },
  { clicksPerSecond: 5, label: 'Médio (5 cps)' },
  { clicksPerSecond: 8, label: 'Agressivo (8 cps)' },
];
const baselineByCps = {};
for (const p of profiles) {
  const r = simulate(p);
  baselineByCps[p.clicksPerSecond] = r;
  console.log(`\n▶ ${p.label}`);
  const m = r.milestones;
  const print = (k, lbl) =>
    console.log(`  ${lbl.padEnd(34, ' ')} ${m[k] != null ? fmtTime(m[k]) : '— não atingido em 90min'}`);
  print('firstUpgrade', '1º upgrade');
  print('desperto',     'Forma Desperto');
  print('firstBossWin', '1º mini-chefão');
  print('azul',         'Guardião Azul');
  print('prestige',     '1ª Ruptura disponível');
  console.log(`  Final: Ki ${fmt(Math.floor(r.totalKi))}, inimigos ${r.enemies}, bosses ${r.bosses}, ess. ${r.essence}, frags est. ${r.fragsGained}`);
}

// ============================================================
// Bloco 2 — Após 1ª Ruptura, comparando estratégias de Forja.
// Usa Médio (5 cps) e os fragments estimados na 1ª run.
// ============================================================
console.log('\n───────────────────────────────────────────────────────');
console.log('■ Bloco 2: Após 1ª Ruptura — comparando estratégias de Forja');
console.log('  Base: 5 cps, fragments da run anterior + 5 bônus de prestígio');
console.log('───────────────────────────────────────────────────────');
const baseRun = baselineByCps[5];
const startingFrags = (baseRun.fragsGained || 0) + 5;
const stratResults = {};
for (const [name, order] of Object.entries(STRATEGIES)) {
  const buy = buyForgeWith(startingFrags, order);
  const r = simulate({ clicksPerSecond: 5, label: name, forge: buy.levels });
  stratResults[name] = { run: r, buy };
  console.log(`\n▶ Estratégia "${name}" (${startingFrags} frags → ${JSON.stringify(buy.levels)})`);
  const m = r.milestones;
  const print = (k, lbl) =>
    console.log(`  ${lbl.padEnd(34, ' ')} ${m[k] != null ? fmtTime(m[k]) : '— não atingido em 90min'}`);
  print('desperto',     'Forma Desperto');
  print('firstBossWin', '1º mini-chefão');
  print('azul',         'Guardião Azul');
  print('prestige',     '2ª Ruptura disponível');
  console.log(`  Frags sobrando: ${buy.leftover} | Ki ${fmt(Math.floor(r.totalKi))} | bosses ${r.bosses}`);
}

// ============================================================
// Bloco 3 — Após 2ª Ruptura: estratégia "boss" cumulativa.
// ============================================================
console.log('\n───────────────────────────────────────────────────────');
console.log('■ Bloco 3: Após 2ª Ruptura — estratégia "boss" cumulativa');
console.log('───────────────────────────────────────────────────────');
const bossRun1 = stratResults.boss;
const totalFrags2 = bossRun1.buy.leftover + (bossRun1.run.fragsGained || 0) + 5;
const buy2 = buyForgeWith(totalFrags2, STRATEGIES.boss, bossRun1.buy.levels);
const r2 = simulate({ clicksPerSecond: 5, forge: buy2.levels });
console.log(`▶ Total acumulado (${totalFrags2} frags) → ${JSON.stringify(buy2.levels)}`);
const m2 = r2.milestones;
const print2 = (k, lbl) =>
  console.log(`  ${lbl.padEnd(34, ' ')} ${m2[k] != null ? fmtTime(m2[k]) : '— não atingido em 90min'}`);
print2('desperto',     'Forma Desperto');
print2('firstBossWin', '1º mini-chefão');
print2('azul',         'Guardião Azul');
print2('prestige',     '3ª Ruptura disponível');
console.log(`  Frags sobrando: ${buy2.leftover} | Ki ${fmt(Math.floor(r2.totalKi))} | bosses ${r2.bosses}`);

// ============================================================
// Bloco 4 — Comparativo: Auto Click (Mente Autônoma) on/off.
// Cenário: jogador casual (3 cps) que destrava Auto Click após 2 rupturas.
// ============================================================
console.log('\n───────────────────────────────────────────────────────');
console.log('■ Bloco 4: Auto Click (Mente Autônoma) — casual');
console.log('───────────────────────────────────────────────────────');
const noAuto = simulate({ clicksPerSecond: 3, forge: { pulso_inicial: 5, eco_de_combate: 3 } });
const withAuto = simulate({ clicksPerSecond: 3, forge: { pulso_inicial: 5, eco_de_combate: 3, mente_autonoma: 1 } });
const cmp = (k, lbl) => {
  const a = noAuto.milestones[k];
  const b = withAuto.milestones[k];
  console.log(`  ${lbl.padEnd(28, ' ')} sem auto: ${fmtTime(a)} | com auto: ${fmtTime(b)}`);
};
cmp('desperto', 'Desperto');
cmp('firstBossWin', '1º mini-chefão');
cmp('azul', 'Guardião Azul');
cmp('prestige', 'Ruptura disponível');

console.log('\n═══════════════════════════════════════════════════════');
console.log(' Validação: caps e custos da Forja');
console.log('═══════════════════════════════════════════════════════');
for (const [id, d] of Object.entries(FORGE_DEFS)) {
  const totalCost = (() => {
    let s = 0;
    for (let l = 0; l < d.max; l++) s += forgeCost(id, l);
    return s;
  })();
  console.log(`  ${id.padEnd(22)} max=${d.max} | custo p/ max: ${fmt(totalCost)} frags`);
}
console.log('═══════════════════════════════════════════════════════');
