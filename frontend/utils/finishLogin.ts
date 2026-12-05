import { routeForRole } from '@/utils/routeForRole';
import type { AuthContextType } from '@/context/AuthContext';
import type { GymContextType } from '@/context/GymContext';

function claims(token: string): Record<string, unknown> {
  try {
    const base64 = token.split('.')[1];
    const padded = base64.replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/**
 * Everything the app does once it holds an access token from login or a social
 * sign-in: store it, adopt the gym it names, and (unless the caller routes
 * itself) go to the role's home.
 */
export async function finishLogin(opts: {
  token: string;
  auth: AuthContextType;
  gym: GymContextType;
  router: { replace: (href: never) => void };
  route?: boolean;
}): Promise<void> {
  const { token, auth, gym, router, route = true } = opts;
  await auth.login(token);

  const { role, gymId } = claims(token);
  if (typeof gymId === 'string') {
    await gym.setCurrentGymId(gymId);
  }
  if (route) {
    routeForRole(router, typeof role === 'string' ? role : null);
  }
}
