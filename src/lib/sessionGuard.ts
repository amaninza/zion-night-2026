import type {
  AccountRoleType,
  ActiveLoginLease,
  Department,
  LoginSecurityState,
  LoginTakeoverRequest,
} from './types';

const ANON_SESSION_TOKEN_KEY = 'zion_night_anon_session_token_v1';

/**
 * Returns an anonymous random session token persisted in `localStorage` on this browser.
 * Collects ZERO device/hardware/IP/User-Agent information, prevents self-lockout when a member
 * closes KakaoTalk/Safari and reopens the QR link on the same phone, while still blocking a
 * second different device from taking over the same account without Admin approval!
 */
export function getMyAnonymousSessionToken(): string {
  if (typeof window === 'undefined') return 'server-token';
  try {
    const existing =
      window.localStorage.getItem(ANON_SESSION_TOKEN_KEY) ||
      window.sessionStorage.getItem(ANON_SESSION_TOKEN_KEY);
    if (existing) {
      window.localStorage.setItem(ANON_SESSION_TOKEN_KEY, existing);
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `sess_${crypto.randomUUID()}`
        : `sess_${Math.random().toString(36).slice(2)}_${Date.now()}`;
    window.localStorage.setItem(ANON_SESSION_TOKEN_KEY, generated);
    return generated;
  } catch {
    return `sess_mem_${Date.now()}`;
  }
}

export function createInitialLoginSecurityState(): LoginSecurityState {
  return {
    activeLeases: {},
    takeoverRequests: [],
  };
}

export function makeAccountKey(roleType: AccountRoleType, identifier: string): string {
  return `${roleType}:${identifier}`;
}

export const ROLE_LABEL_KO: Record<AccountRoleType, string> = {
  MEMBER: '성도',
  JUDGE: '심사위원',
  MC: '사회자',
  PASTOR: '담임강사님',
  ADMIN: '관리자',
};

/**
 * Checks whether another session currently holds an active login lease on `accountKey`.
 * Leases older than 18 hours automatically expire so stale yesterday tabs never block morning login.
 */
export function findConflictingLease(
  state: LoginSecurityState,
  accountKey: string,
  myToken: string
): ActiveLoginLease | null {
  const lease = state.activeLeases[accountKey];
  if (!lease) return null;
  if (lease.sessionToken === myToken) return null;
  const ageMs = Date.now() - new Date(lease.loggedInAt).getTime();
  if (ageMs > 18 * 3600 * 1000) return null;
  return lease;
}

export function acquireAccountLease(
  state: LoginSecurityState,
  params: {
    accountKey: string;
    roleType: AccountRoleType;
    displayName: string;
    department?: Department;
    sessionToken: string;
  }
): LoginSecurityState {
  return {
    ...state,
    activeLeases: {
      ...state.activeLeases,
      [params.accountKey]: {
        accountKey: params.accountKey,
        roleType: params.roleType,
        displayName: params.displayName,
        department: params.department,
        sessionToken: params.sessionToken,
        loggedInAt: new Date().toISOString(),
      },
    },
  };
}

export function releaseAccountLease(
  state: LoginSecurityState,
  accountKey: string,
  myToken: string
): LoginSecurityState {
  const cur = state.activeLeases[accountKey];
  if (!cur || cur.sessionToken !== myToken) return state;
  const nextLeases = { ...state.activeLeases };
  delete nextLeases[accountKey];
  return {
    ...state,
    activeLeases: nextLeases,
  };
}

export function submitLoginTakeoverRequest(
  state: LoginSecurityState,
  params: {
    accountKey: string;
    roleType: AccountRoleType;
    displayName: string;
    department?: Department;
    phoneLast4Masked: string;
    requesterToken: string;
  }
): { nextState: LoginSecurityState; request: LoginTakeoverRequest } {
  const existingPending = state.takeoverRequests.find(
    (r) =>
      r.accountKey === params.accountKey &&
      r.requesterToken === params.requesterToken &&
      r.status === 'PENDING'
  );
  if (existingPending) {
    return { nextState: state, request: existingPending };
  }

  const req: LoginTakeoverRequest = {
    id: `takeover_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    accountKey: params.accountKey,
    roleType: params.roleType,
    displayName: params.displayName,
    department: params.department,
    phoneLast4Masked: params.phoneLast4Masked,
    requesterToken: params.requesterToken,
    requestedAt: new Date().toISOString(),
    status: 'PENDING',
  };

  return {
    nextState: {
      ...state,
      takeoverRequests: [req, ...state.takeoverRequests],
    },
    request: req,
  };
}

/**
 * Admin approves or rejects a login takeover request after verifying the real person.
 * On APPROVE: immediately transfers `activeLeases[accountKey]` to `requesterToken`,
 * which simultaneously blocks/logs out the previous session!
 */
export function resolveLoginTakeoverRequest(
  state: LoginSecurityState,
  requestId: string,
  approve: boolean
): LoginSecurityState {
  const target = state.takeoverRequests.find((r) => r.id === requestId);
  if (!target) return state;

  const updatedRequests = state.takeoverRequests.map((r) => {
    if (r.id === requestId) {
      return { ...r, status: approve ? ('APPROVED' as const) : ('REJECTED' as const) };
    }
    if (approve && r.accountKey === target.accountKey && r.status === 'PENDING') {
      return { ...r, status: 'REJECTED' as const };
    }
    return r;
  });

  if (!approve) {
    return {
      ...state,
      takeoverRequests: updatedRequests,
    };
  }

  return {
    activeLeases: {
      ...state.activeLeases,
      [target.accountKey]: {
        accountKey: target.accountKey,
        roleType: target.roleType,
        displayName: target.displayName,
        department: target.department,
        sessionToken: target.requesterToken,
        loggedInAt: new Date().toISOString(),
      },
    },
    takeoverRequests: updatedRequests,
  };
}
