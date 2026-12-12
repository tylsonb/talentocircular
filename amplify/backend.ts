import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';

const backend = defineBackend({
  auth,
  data,
});

const { cfnUserPool, cfnUserPoolClient } =
  backend.auth.resources.cfnResources;

// OP-11: política de contraseñas (mínimo 10, mayúscula, minúscula, número).
cfnUserPool.policies = {
  passwordPolicy: {
    minimumLength: 10,
    requireUppercase: true,
    requireLowercase: true,
    requireNumbers: true,
    requireSymbols: false,
    temporaryPasswordValidityDays: 7,
  },
};

cfnUserPoolClient.preventUserExistenceErrors = 'ENABLED';
