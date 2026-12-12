'use client';

import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';
import { configureAmplify } from './config';

// Cliente Data para el navegador: operaciones con la identidad del usuario
// autenticado. La configuración se aplica al importar el módulo (los efectos
// de los componentes hijos corren antes que los del provider).
configureAmplify();

export const client = generateClient<Schema>();
