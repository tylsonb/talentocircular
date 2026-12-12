// Puntuación determinística de coincidencias (design §14, pesos del MVP demo).

export type Pub = {
  id: string;
  ownerId: string;
  categoryId?: string | null;
  skillId?: string | null;
  skillName?: string | null;
  categoryName?: string | null;
  title?: string | null;
  city?: string | null;
  commune?: string | null;
  modality?: string | null;
  status?: string | null;
  createdAt?: string | null;
};

export type ScoredMatch = {
  score: number;
  reciprocal: boolean;
  reasons: string[];
};

const COMPATIBLE_MODALITY = new Set(['ONLINE', 'HYBRID']);

// `kind`: OFFER_FOR_MY_NEED (la candidata es una oferta que cubre mi necesidad)
// o NEED_FOR_MY_OFFER (la candidata es una necesidad que mi oferta cubre).
export function scoreCandidate(
  kind: 'OFFER_FOR_MY_NEED' | 'NEED_FOR_MY_OFFER',
  mine: Pub,
  theirs: Pub,
  reciprocal: boolean,
): ScoredMatch {
  let score = reciprocal ? 100 : 0;
  const reasons: string[] = [];
  const action =
    kind === 'OFFER_FOR_MY_NEED' ? 'Ofrece' : 'Necesita';
  const mineLabel =
    kind === 'OFFER_FOR_MY_NEED' ? 'que tú necesitas' : 'que tú ofreces';

  if (reciprocal) {
    reasons.push('Intercambio recíproco: ambos se complementan');
  }
  if (mine.skillId && mine.skillId === theirs.skillId) {
    score += 50;
    reasons.push(
      `${action} ${theirs.skillName ?? 'lo mismo'}, ${mineLabel}`,
    );
  } else if (mine.categoryId && mine.categoryId === theirs.categoryId) {
    score += 20;
    reasons.push(
      `${action} algo de ${theirs.categoryName ?? 'la misma categoría'}, ${mineLabel}`,
    );
  }
  if (mine.city && mine.city === theirs.city) {
    score += 10;
    reasons.push(`Misma ciudad: ${theirs.city}`);
  }
  if (
    COMPATIBLE_MODALITY.has(theirs.modality ?? '') ||
    COMPATIBLE_MODALITY.has(mine.modality ?? '') ||
    mine.modality === theirs.modality
  ) {
    score += 5;
    reasons.push('Modalidad compatible');
  }
  return { score, reciprocal, reasons };
}

// Orden determinístico: recíprocas primero, luego score desc, luego createdAt
// desc, luego id (design §14.5).
export function compareMatches<
  T extends { reciprocal: boolean; score: number; createdAt?: string | null; id: string },
>(a: T, b: T): number {
  if (a.reciprocal !== b.reciprocal) return a.reciprocal ? -1 : 1;
  if (a.score !== b.score) return b.score - a.score;
  const ca = a.createdAt ?? '';
  const cb = b.createdAt ?? '';
  if (ca !== cb) return cb.localeCompare(ca);
  return a.id.localeCompare(b.id);
}
