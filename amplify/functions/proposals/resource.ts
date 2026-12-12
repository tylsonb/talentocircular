import { defineFunction } from '@aws-amplify/backend';

export const proposals = defineFunction({
  name: 'proposals',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
});
