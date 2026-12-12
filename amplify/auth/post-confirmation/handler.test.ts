import { beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());

vi.mock('@aws-sdk/client-cognito-identity-provider', () => ({
  CognitoIdentityProviderClient: class {
    send = send;
  },
  AdminAddUserToGroupCommand: class {
    constructor(public input: unknown) {}
  },
}));

import { handler } from './handler';

function event(triggerSource: string) {
  return {
    version: '1',
    region: 'us-east-2',
    userPoolId: 'us-east-2_abc',
    userName: 'uuid-123',
    triggerSource,
    callerContext: { awsSdkVersion: 'x', clientId: 'y' },
    request: { userAttributes: {} },
    response: {},
  } as Parameters<typeof handler>[0];
}

describe('post-confirmation', () => {
  beforeEach(() => send.mockReset());

  it('ConfirmSignUp agrega el usuario al grupo USER', async () => {
    send.mockResolvedValue({});
    const e = event('PostConfirmation_ConfirmSignUp');
    const result = await handler(e, {} as never, () => undefined);
    expect(result).toBe(e);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0].input).toEqual({
      GroupName: 'USER',
      UserPoolId: 'us-east-2_abc',
      Username: 'uuid-123',
    });
  });

  it('ConfirmForgotPassword NO modifica grupos', async () => {
    const e = event('PostConfirmation_ConfirmForgotPassword');
    const result = await handler(e, {} as never, () => undefined);
    expect(result).toBe(e);
    expect(send).not.toHaveBeenCalled();
  });
});
