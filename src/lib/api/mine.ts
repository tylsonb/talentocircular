import { cookiesClient } from '@/lib/amplify/server';
import type { ServerSession } from '@/lib/auth/server';

// Lecturas autenticadas del propio usuario (cookie-based, modo userPool).

export async function getMyProfile(session: ServerSession) {
  const res = await cookiesClient.models.Users.get({ id: session.userId });
  return res.data ?? null;
}

export async function listMyOffers(session: ServerSession) {
  const res = await cookiesClient.models.Offers.listOffersByOwner({
    ownerId: session.userId,
  });
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return res.data ?? [];
}

export async function listMyNeeds(session: ServerSession) {
  const res = await cookiesClient.models.Needs.listNeedsByOwner({
    ownerId: session.userId,
  });
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return res.data ?? [];
}
