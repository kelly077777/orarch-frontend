import { useAuth } from '../hooks/useAuth';

const WRITE = ['ADMIN', 'MANAGER', 'ARCHITECT', 'ENGINEER'];
const DELETE = ['ADMIN', 'MANAGER', 'ARCHITECT'];
const MANAGE = ['ADMIN', 'MANAGER'];

export function usePerms() {
  const { user } = useAuth();
  const role = user && user.role ? user.role : '';
  return {
    role,
    canWrite: WRITE.includes(role),
    canDelete: DELETE.includes(role),
    canDecide: DELETE.includes(role),
    canManage: MANAGE.includes(role),
    isAdmin: role === 'ADMIN',
  };
}
