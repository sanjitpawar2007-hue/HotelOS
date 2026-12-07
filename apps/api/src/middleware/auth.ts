import type { NextFunction, Request, Response } from 'express';
import type { RoleCode } from '@hotelos/shared';
import { ApiError } from '../services/errors.js';
import type { SmartServeStore, StaffAuthContext } from '../services/storeTypes.js';
import { verifyGuestToken, type GuestTokenPayload } from '../utils/guestToken.js';

declare global {
  namespace Express {
    interface Request {
      staffAuth?: StaffAuthContext;
      guestClaims?: GuestTokenPayload;
    }
  }
}

export function createAuthMiddleware(store: SmartServeStore) {
  function requireStaff(allowedRoles: RoleCode[]) {
    return async (req: Request, _res: Response, next: NextFunction) => {
      try {
        const authHeader = req.header('authorization') ?? '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
        if (!token) {
          throw new ApiError(401, 'MISSING_TOKEN', 'Authorization Bearer token required');
        }
        const requestedRestaurantId = req.header('x-restaurant-id') ?? undefined;
        const staffAuth = await store.verifyStaffBearerToken(token, requestedRestaurantId);

        if (
          !staffAuth.isSuperAdmin &&
          (!staffAuth.roleCode || !allowedRoles.includes(staffAuth.roleCode))
        ) {
          throw new ApiError(403, 'FORBIDDEN', 'Insufficient role permissions for this action');
        }

        if (allowedRoles.length === 1 && allowedRoles[0] === 'super_admin' && !staffAuth.isSuperAdmin) {
          throw new ApiError(403, 'SUPER_ADMIN_ONLY', 'Super Admin access required');
        }

        req.staffAuth = staffAuth;
        next();
      } catch (err) {
        next(err);
      }
    };
  }

  async function requireGuest(req: Request, _res: Response, next: NextFunction) {
    try {
      const token = req.header('x-guest-session-token')?.trim() ?? '';
      if (!token) {
        throw new ApiError(401, 'MISSING_GUEST_TOKEN', 'Guest table session token required');
      }
      const claims = verifyGuestToken(token);
      if (!claims) {
        throw new ApiError(401, 'INVALID_GUEST_TOKEN', 'Invalid or expired guest session token');
      }
      await store.verifyGuestClaims(claims);
      req.guestClaims = claims;
      next();
    } catch (err) {
      next(err);
    }
  }

  return { requireStaff, requireGuest };
}
