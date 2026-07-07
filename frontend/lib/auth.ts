export interface User {
  id: number;
  name: string;
  email: string;
  mobile: string;
  role: string;
  school_id: number | null;
  school_name: string | null;
}

export const getToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
};

export const getUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  const user = localStorage.getItem('user');
  return user ? JSON.parse(user) : null;
};

export const setAuth = (token: string, user: User, mustChangePassword = false): void => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  localStorage.setItem('must_change_password', mustChangePassword ? 'true' : 'false');
};

export const getMustChangePassword = (): boolean => {
  if (typeof window === 'undefined') return false;
  return localStorage.getItem('must_change_password') === 'true';
};

export const clearMustChangePassword = (): void => {
  localStorage.setItem('must_change_password', 'false');
};

export const clearAuth = (): void => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('must_change_password');
};

export const isLoggedIn = (): boolean => {
  return !!getToken();
};

export const isSuperAdmin = (): boolean => {
  const user = getUser();
  return user?.role === 'Super Admin';
};

export const isBranchAdmin = (): boolean => {
  const user = getUser();
  return user?.role === 'Branch Admin';
};