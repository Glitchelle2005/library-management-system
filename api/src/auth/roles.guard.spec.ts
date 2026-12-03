import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from './roles.guard';

function createMockContext(user: { id?: number; role?: Role } | undefined): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('RolesGuard', () => {
  let reflector: Reflector;
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('allows access when no @Roles metadata is set on the route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    const ctx = createMockContext({ id: 1, role: Role.PATRON });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('allows LIBRARIAN access to a LIBRARIAN-only route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.LIBRARIAN]);
    const ctx = createMockContext({ id: 2, role: Role.LIBRARIAN });

    expect(guard.canActivate(ctx)).toBe(true);
  });

  it('throws ForbiddenException when a PATRON accesses a LIBRARIAN-only route', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.LIBRARIAN]);
    const ctx = createMockContext({ id: 1, role: Role.PATRON });

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('throws ForbiddenException when request.user is missing', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.LIBRARIAN]);
    const ctx = createMockContext(undefined);

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
