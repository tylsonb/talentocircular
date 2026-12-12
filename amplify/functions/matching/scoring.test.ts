import { describe, expect, it } from 'vitest';
import { compareMatches, scoreCandidate, type Pub } from './scoring';

const pub = (o: Partial<Pub>): Pub => ({
  id: 'x',
  ownerId: 'u',
  modality: 'ONLINE',
  ...o,
});

describe('scoreCandidate', () => {
  it('misma skill suma +50 con razón en español', () => {
    const r = scoreCandidate(
      'OFFER_FOR_MY_NEED',
      pub({ skillId: 'ing', categoryId: 'edu' }),
      pub({ skillId: 'ing', categoryId: 'edu', skillName: 'Inglés', city: 'Santiago' }),
      false,
    );
    expect(r.score).toBe(50 + 5); // skill + modalidad compatible
    expect(r.reasons.join(' ')).toContain('Inglés');
  });

  it('reciprocidad suma +100 y se marca', () => {
    const r = scoreCandidate(
      'NEED_FOR_MY_OFFER',
      pub({ skillId: 'd', categoryId: 'c1', city: 'Santiago' }),
      pub({ skillId: 'x', categoryId: 'c1', city: 'Santiago' }),
      true,
    );
    expect(r.reciprocal).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(100);
  });
});

describe('compareMatches — caso del documento', () => {
  // A ofrece diseño y necesita inglés; B ofrece inglés y necesita diseño →
  // recíproco primero; C solo ofrece inglés (unidireccional).
  it('recíproco primero, luego score desc; sin auto-matches', () => {
    const myNeed = pub({ id: 'n1', ownerId: 'A', skillId: 'ing', categoryId: 'edu' });
    const bOffer = pub({ id: 'o1', ownerId: 'B', skillId: 'ing', categoryId: 'edu', createdAt: '2026-01-01' });
    const cOffer = pub({ id: 'o2', ownerId: 'C', skillId: 'ing', categoryId: 'edu', createdAt: '2026-01-02' });
    const matches = [
      { id: 'm-c', reciprocal: false, ...scoreCandidate('OFFER_FOR_MY_NEED', myNeed, cOffer, false), createdAt: '2026-01-02' },
      { id: 'm-b', reciprocal: true, ...scoreCandidate('OFFER_FOR_MY_NEED', myNeed, bOffer, true), createdAt: '2026-01-01' },
    ];
    matches.sort(compareMatches);
    expect(matches[0].id).toBe('m-b');
    expect(matches[0].reciprocal).toBe(true);
    // Self-matches se excluyen antes de puntuar (ownerId === sub filtrado en handler).
  });

  it('desempate determinístico por createdAt desc e id', () => {
    const a = { id: 'a', reciprocal: false, score: 10, createdAt: '2026-01-01' };
    const b = { id: 'b', reciprocal: false, score: 10, createdAt: '2026-01-02' };
    expect(compareMatches(a, b)).toBeGreaterThan(0);
  });
});
