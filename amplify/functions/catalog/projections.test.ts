import { describe, expect, it } from 'vitest';
import {
  gsiStatusCreated,
  normalizeSearchText,
  profileCompleted,
  toPublicNeed,
  toPublicOffer,
  toPublicProfile,
} from './projections';

describe('normalizeSearchText', () => {
  it('minúsculas y sin tildes', () => {
    expect(normalizeSearchText('Diseño Gráfico', 'Ñuñoa')).toBe(
      'diseno grafico nunoa',
    );
  });
  it('ignora nulos y colapsa espacios', () => {
    expect(normalizeSearchText('  Hola   ', null, 'Mundo  ', undefined)).toBe(
      'hola mundo',
    );
  });
});

describe('gsiStatusCreated', () => {
  it('formato STATUS#isoDate', () => {
    expect(gsiStatusCreated('ACTIVE', '2026-01-01T00:00:00.000Z')).toBe(
      'ACTIVE#2026-01-01T00:00:00.000Z',
    );
  });
});

describe('profileCompleted', () => {
  it('requiere displayName, city y bio no vacíos', () => {
    expect(
      profileCompleted({ displayName: 'Ana', city: 'Santiago', bio: 'hola' }),
    ).toBe(true);
    expect(profileCompleted({ displayName: 'Ana', city: ' ', bio: 'x' })).toBe(
      false,
    );
    expect(profileCompleted({ displayName: 'Ana' })).toBe(false);
  });
});

describe('toPublicProfile', () => {
  const user = {
    id: 'u1',
    cognitoSub: 'sub-secret-9f8e7d',
    email: 'a@b.cl',
    phone: '+569',
    firstName: 'Zoe',
    lastName: 'Quinn',
    displayName: 'Anita',
    bio: 'Diseñadora',
    city: 'Santiago',
    commune: 'Providencia',
    modality: 'HYBRID',
    portfolioUrl: 'https://a.cl',
    ratingCount: 4,
    ratingSum: 18,
    fulfillmentSum: 20,
    communicationSum: 16,
    completedExchanges: 3,
  };

  it('no expone PII (email/phone/nombre real/cognitoSub)', () => {
    const p = toPublicProfile(user) as Record<string, unknown>;
    for (const banned of [
      'email',
      'phone',
      'firstName',
      'lastName',
      'cognitoSub',
    ]) {
      expect(p).not.toHaveProperty(banned);
      expect(JSON.stringify(p)).not.toContain(String(user[banned as never]));
    }
    expect(p.id).toBe('u1');
    expect(p.displayName).toBe('Anita');
  });

  it('calcula promedios de rating', () => {
    const p = toPublicProfile(user);
    expect(p.rating.average).toBeCloseTo(4.5);
    expect(p.rating.total).toBe(4);
    expect(p.rating.completedExchanges).toBe(3);
  });

  it('sin reseñas → promedios null', () => {
    const p = toPublicProfile({ ...user, ratingCount: 0 });
    expect(p.rating.average).toBeNull();
  });
});

describe('proyecciones de publicaciones', () => {
  const offer = {
    id: 'o1',
    ownerId: 'u1',
    title: 'Clases de guitarra',
    description: 'Desc',
    modality: 'ONLINE',
    city: 'Santiago',
    skillId: 's1',
    categoryId: 'c1',
    estimatedHours: 2,
    status: 'ACTIVE',
    createdAt: 'x',
    searchText: 'clases',
    moderationReason: 'nope',
  };
  const ctx = {
    ownerDisplayName: 'Anita',
    categoryName: 'Música',
    skillName: 'Guitarra',
  };

  it('PublicOffer incluye nombres y no campos internos', () => {
    const p = toPublicOffer(offer, ctx) as Record<string, unknown>;
    expect(p.ownerDisplayName).toBe('Anita');
    expect(p.skillName).toBe('Guitarra');
    expect(p).not.toHaveProperty('searchText');
    expect(p).not.toHaveProperty('moderationReason');
    expect(p).not.toHaveProperty('gsiStatusCreated');
  });

  it('PublicNeed expone expectedHours y deadline', () => {
    const p = toPublicNeed(
      { ...offer, expectedHours: 3, deadline: '2026-02-01' },
      ctx,
    );
    expect(p.expectedHours).toBe(3);
    expect(p.deadline).toBe('2026-02-01');
  });
});
