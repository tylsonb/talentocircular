import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';
import outputs from '../../../amplify_outputs.json';

// Lecturas públicas del marketplace desde Server Components: identidad de
// invitado (identityPool). Las custom queries pasan por la Lambda `catalog`.
Amplify.configure(outputs, { ssr: true });
const guestClient = generateClient<Schema>({ authMode: 'identityPool' });

export type ListFilters = {
  categoryId?: string;
  city?: string;
  modality?: 'ONLINE' | 'IN_PERSON' | 'HYBRID';
  keyword?: string;
  limit?: number;
  nextToken?: string;
};

export async function listCategories() {
  const res = await guestClient.models.Categories.list();
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return (res.data ?? []).filter((c) => c.isActive);
}

export async function listSkillsByCategory(categoryId: string) {
  const res = await guestClient.models.Skills.listSkillsByCategory(
    { categoryId },
    
  );
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return (res.data ?? []).filter((s) => s.isActive);
}

export async function listPublicOffers(filters: ListFilters) {
  const res = await guestClient.queries.listPublicOffers({ ...filters });
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return res.data;
}

export async function listPublicNeeds(filters: ListFilters) {
  const res = await guestClient.queries.listPublicNeeds({ ...filters });
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return res.data;
}

export async function getPublicOffer(id: string) {
  const res = await guestClient.queries.getOffer({ id });
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return res.data;
}

export async function getPublicNeed(id: string) {
  const res = await guestClient.queries.getNeed({ id });
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return res.data;
}

export async function getPublicProfile(id: string) {
  const res = await guestClient.queries.getPublicProfile({ id });
  if (res.errors?.length) throw new Error(res.errors[0].message);
  return res.data;
}



