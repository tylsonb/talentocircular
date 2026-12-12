// Lógica pura del catálogo (testeable): normalización de búsqueda, claves de
// índice, completitud de perfil y proyecciones públicas (design §6.6: nunca
// email/phone/firstName/lastName/cognitoSub).

export function normalizeSearchText(
  ...parts: (string | null | undefined)[]
): string {
  return parts
    .filter((p): p is string => typeof p === 'string' && p.length > 0)
    .join(' ')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

export function gsiStatusCreated(status: string, createdAt: string): string {
  return `${status}#${createdAt}`;
}

export function profileCompleted(user: {
  displayName?: string | null;
  city?: string | null;
  bio?: string | null;
}): boolean {
  return Boolean(user.displayName?.trim() && user.city?.trim() && user.bio?.trim());
}

export interface RatingSummary {
  average: number | null;
  total: number;
  fulfillmentAverage: number | null;
  communicationAverage: number | null;
  completedExchanges: number;
}

export function ratingSummary(user: {
  ratingCount?: number;
  ratingSum?: number;
  fulfillmentSum?: number;
  communicationSum?: number;
  completedExchanges?: number;
}): RatingSummary {
  const total = user.ratingCount ?? 0;
  return {
    average: total > 0 ? (user.ratingSum ?? 0) / total : null,
    total,
    fulfillmentAverage: total > 0 ? (user.fulfillmentSum ?? 0) / total : null,
    communicationAverage:
      total > 0 ? (user.communicationSum ?? 0) / total : null,
    completedExchanges: user.completedExchanges ?? 0,
  };
}

// Proyección pública del perfil: sin PII (design §6.6).
export function toPublicProfile(user: Record<string, unknown>) {
  return {
    id: user.id,
    displayName: user.displayName ?? null,
    avatarUrl: null,
    bio: user.bio ?? null,
    city: user.city ?? null,
    commune: user.commune ?? null,
    modality: user.modality ?? null,
    portfolioUrl: user.portfolioUrl ?? null,
    rating: ratingSummary(user),
  };
}

interface PublicationContext {
  ownerDisplayName: string | null;
  categoryName: string | null;
  skillName: string | null;
}

export function toPublicOffer(
  offer: Record<string, unknown>,
  ctx: PublicationContext,
) {
  return {
    id: offer.id,
    title: offer.title,
    description: offer.description,
    modality: offer.modality ?? null,
    city: offer.city ?? null,
    commune: offer.commune ?? null,
    estimatedHours: offer.estimatedHours ?? null,
    availability: offer.availability ?? null,
    requirements: offer.requirements ?? null,
    status: offer.status,
    createdAt: offer.createdAt,
    categoryId: offer.categoryId,
    categoryName: ctx.categoryName,
    skillId: offer.skillId,
    skillName: ctx.skillName,
    ownerId: offer.ownerId,
    ownerDisplayName: ctx.ownerDisplayName,
  };
}

export function toPublicNeed(
  need: Record<string, unknown>,
  ctx: PublicationContext,
) {
  return {
    id: need.id,
    title: need.title,
    description: need.description,
    modality: need.modality ?? null,
    city: need.city ?? null,
    commune: need.commune ?? null,
    expectedHours: need.expectedHours ?? null,
    deadline: need.deadline ?? null,
    status: need.status,
    createdAt: need.createdAt,
    categoryId: need.categoryId,
    categoryName: ctx.categoryName,
    skillId: need.skillId,
    skillName: ctx.skillName,
    ownerId: need.ownerId,
    ownerDisplayName: ctx.ownerDisplayName,
  };
}
