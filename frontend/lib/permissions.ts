import { getUser } from './auth';
import api from './api';

let cachedPermissions: any[] = [];
let isFetched = false;

export const fetchAndCachePermissions = async () => {
  const user = getUser();
  if (!user) return [];
  if (user.role === 'Super Admin') {
    isFetched = true;
    return ['all'];
  }
  
  try {
    const res = await api.get(`/permissions/user/${user.id}`);
    cachedPermissions = [
      ...(res.data.role_permissions || []),
      ...(res.data.custom_permissions || [])
    ];
    isFetched = true;
    return cachedPermissions;
  } catch {
    return [];
  }
};

export const can = (module: string, action: string = 'view'): boolean => {
  const user = getUser();
  if (!user) return false;
  if (user.role === 'Super Admin') return true;
  
  // For Branch Admin, if no permissions are explicitly fetched/set, allow default access
  if (user.role === 'Branch Admin' && isFetched && cachedPermissions.length === 0) {
    const branchAdminDefaultModules = [
      'dashboard', 'school_settings', 'classes', 'students', 'admissions', 'attendance', 'tc', 'id_cards', 'promotions'
    ];
    return branchAdminDefaultModules.includes(module) && action === 'view';
  }

  return cachedPermissions.some(p => p.module === module && p.action === action);
};

export const getCachedPermissions = () => cachedPermissions;
