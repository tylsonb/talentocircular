import { defineFunction } from '@aws-amplify/backend';

export const matching = defineFunction({
  name: 'matching',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
});
