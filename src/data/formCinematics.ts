// ============================================================
// AURA BREAK — Phase 2.3.3: Cinemáticas de transformação
// Configuração visual de cada cutscene de forma.
// O componente FormTransformationCinematic lê este arquivo.
// ============================================================
import type { FormId } from '@/types/game';

export type CinematicTheme =
  | 'awakening_gold'      // Desperto
  | 'spacetime_break'     // Ascendente Azul
  | 'reality_curve'       // Aura Divina (preparado, não obrigatório usar)
  | 'silver_silence';     // Reflexo Prateado (preparado)

export interface FormCinematic {
  formId: FormId;
  theme: CinematicTheme;
  /** Cor primária dos efeitos. */
  primary: string;
  /** Cor secundária / acento. */
  secondary: string;
  /** Texto principal da cutscene (caps). */
  title: string;
  /** Subtítulo opcional. */
  subtitle?: string;
  /** Duração total em ms. */
  durationMs: number;
}

export const FORM_CINEMATICS: Partial<Record<FormId, FormCinematic>> = {
  desperto: {
    formId: 'desperto',
    theme: 'awakening_gold',
    primary: '#fbbf24',
    secondary: '#fde047',
    title: 'A AURA DESPERTOU',
    subtitle: 'A chama dourada acordou em você.',
    durationMs: 4200,
  },
  ascendente_azul: {
    formId: 'ascendente_azul',
    theme: 'spacetime_break',
    primary: '#22d3ee',
    secondary: '#67e8f9',
    title: 'A RESSONÂNCIA AZUL QUEBROU O TEMPO',
    subtitle: 'O espaço se dobra ao seu Ki.',
    durationMs: 5200,
  },
  aura_divina: {
    formId: 'aura_divina',
    theme: 'reality_curve',
    primary: '#a78bfa',
    secondary: '#c4b5fd',
    title: 'A REALIDADE SE CURVOU À SUA AURA',
    subtitle: 'A gravidade obedece ao seu poder.',
    durationMs: 5400,
  },
  reflexo_prateado: {
    formId: 'reflexo_prateado',
    theme: 'silver_silence',
    primary: '#e2e8f0',
    secondary: '#f8fafc',
    title: 'O INSTINTO ULTRAPASSOU A EXISTÊNCIA',
    subtitle: 'O silêncio é a sua arma.',
    durationMs: 5400,
  },
};

export function findFormCinematic(formId: FormId): FormCinematic | undefined {
  return FORM_CINEMATICS[formId];
}
