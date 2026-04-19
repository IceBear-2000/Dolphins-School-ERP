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

export const setAuth = (token: string, user: User): void => {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
};

export const clearAuth = (): void => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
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