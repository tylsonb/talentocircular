import { z } from 'zod';

// Esquemas compartidos entre formularios y handlers Lambda (misma política
// que catalog/handler.ts).

export const modalityEnum = z.enum(['ONLINE', 'IN_PERSON', 'HYBRID'], {
  message: 'Selecciona una modalidad.',
});

export const profileSchema = z.object({
  displayName: z
    .string()
    .min(2, 'El nombre visible debe tener al menos 2 caracteres.')
    .max(60, 'Máximo 60 caracteres.'),
  firstName: z.string().min(1, 'Ingresa tu nombre.'),
  lastName: z.string().min(1, 'Ingresa tu apellido.'),
  bio: z.string().max(500, 'Máximo 500 caracteres.').optional(),
  city: z.string().optional(),
  commune: z.string().optional(),
  modality: modalityEnum.optional(),
  portfolioUrl: z
    .string()
    .url('Ingresa una URL válida (https://…).')
    .optional()
    .or(z.literal('')),
  phone: z.string().optional(),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const offerSchema = z.object({
  skillId: z.string().min(1, 'Selecciona una habilidad.'),
  title: z.string().min(3, 'El título debe tener al menos 3 caracteres.').max(120),
  description: z
    .string()
    .min(10, 'Describe tu oferta (mínimo 10 caracteres).')
    .max(2000),
  modality: modalityEnum,
  city: z.string().optional(),
  commune: z.string().optional(),
  estimatedHours: z.coerce
    .number({ message: 'Ingresa las horas estimadas.' })
    .positive('Debe ser mayor a 0.')
    .max(1000),
  availability: z.string().max(200).optional(),
  requirements: z.string().max(500).optional(),
});
export type OfferInput = z.infer<typeof offerSchema>;

export const needSchema = z.object({
  skillId: z.string().min(1, 'Selecciona una habilidad.'),
  title: z.string().min(3, 'El título debe tener al menos 3 caracteres.').max(120),
  description: z
    .string()
    .min(10, 'Describe lo que necesitas (mínimo 10 caracteres).')
    .max(2000),
  modality: modalityEnum,
  city: z.string().optional(),
  commune: z.string().optional(),
  expectedHours: z.coerce
    .number({ message: 'Ingresa las horas esperadas.' })
    .positive('Debe ser mayor a 0.')
    .max(1000),
  deadline: z.string().min(8, 'Ingresa una fecha límite.'),
});
export type NeedInput = z.infer<typeof needSchema>;
