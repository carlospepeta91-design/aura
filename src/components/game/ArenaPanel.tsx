'use client';

// ============================================================
// ArenaPanel — palco central: inimigo (em cima), Aura (centro)
// e progresso de transformação. O TechniqueBar fica logo abaixo
// na coluna central no GameScreen.
// ============================================================

import EnemyPanel from './EnemyPanel';
import AuraCharacter from './AuraCharacter';
import TransformationProgress from './TransformationProgress';

export default function ArenaPanel() {
  return (
    <div className="w-full flex flex-col items-stretch gap-3">
      <EnemyPanel />
      <div className="relative flex flex-col items-center justify-center min-h-[420px] lg:min-h-[460px]">
        <AuraCharacter />
      </div>
      <TransformationProgress />
    </div>
  );
}
