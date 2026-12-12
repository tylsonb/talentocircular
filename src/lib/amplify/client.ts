'use client';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';

// Cliente Data para el navegador: operaciones con la identidad del usuario
// autenticado. Llamar configureAmplify() antes de usarlo.
export const client = generateClient<Schema>();
