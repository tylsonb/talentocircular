import { defineFunction } from '@aws-amplify/backend';

export const agreements = defineFunction({
  name: 'agreements',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
});
