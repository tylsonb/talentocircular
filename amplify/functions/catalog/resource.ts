import { defineFunction } from '@aws-amplify/backend';

export const catalog = defineFunction({
  name: 'catalog',
  resourceGroupName: 'data',
  timeoutSeconds: 10,
});
