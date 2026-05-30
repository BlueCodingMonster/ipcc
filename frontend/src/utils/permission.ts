/**
 * 前端权限判断工具
 * 读取 localStorage 中缓存的 user 对象进行角色判断
 */

export interface UserInfo {
  id: string;
  username: string;
  realName?: string;
  email?: string;
  roles: string[];
  orgScopes?: string[];
}

export function getCurrentUser(): UserInfo | null {
  try {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function hasRole(...roles: string[]): boolean {
  const user = getCurrentUser();
  if (!user?.roles) return false;
  if (user.roles.includes('ADMIN')) return true; // ADMIN has all permissions
  return roles.some((r) => user.roles.includes(r));
}

export function isAdmin(): boolean {
  return hasRole('ADMIN');
}

/**
 * 获取用户可见的菜单 key 列表
 * 基于角色权限矩阵（docs/design/角色权限划分.md §3）
 */
export function getVisibleMenuKeys(): string[] {
  const user = getCurrentUser();
  if (!user?.roles) return [];

  const roles = user.roles;
  const isAdmin = roles.includes('ADMIN');
  const isGroupManager = roles.includes('GROUP_MANAGER');
  const isOrgManager = roles.includes('ORG_MANAGER');
  const isEnergyOfficer = roles.includes('ENERGY_OFFICER');
  const isViewer = roles.includes('VIEWER');

  // ADMIN sees everything
  if (isAdmin) {
    return [
      '/dashboard',
      '/energy/entry', '/energy/analysis', '/energy/production', '/energy/target',
      '/carbon/accounting', '/carbon/factor',
      '/alert/list', '/alert/rules',
      '/report',
      '/system/org', '/system/energy-config', '/system/permission', '/system/equipment', '/system/instrument', '/system/info', '/system/audit',
    ];
  }

  const keys: string[] = [];

  // 综合看板 — everyone
  keys.push('/dashboard');

  // 能耗管理
  if (isEnergyOfficer) {
    keys.push('/energy/entry', '/energy/analysis', '/energy/production');
  } else if (isOrgManager) {
    keys.push('/energy/analysis', '/energy/production', '/energy/target');
  } else if (isGroupManager || isViewer) {
    keys.push('/energy/analysis');
  }

  // 碳排管理 — Phase II, visible to admin only
  // (already handled above in isAdmin)

  // 预警中心
  if (isAdmin || isGroupManager || isOrgManager || isEnergyOfficer || isViewer) {
    keys.push('/alert/list');
  }
  if (isAdmin || isOrgManager) {
    keys.push('/alert/rules');
  }

  // 报表中心 — all logged-in users
  keys.push('/report');

  // 系统管理
  if (isAdmin) {
    keys.push('/system/org', '/system/energy-config', '/system/permission', '/system/equipment', '/system/instrument', '/system/info');
  } else if (isOrgManager || isEnergyOfficer || isViewer || isGroupManager) {
    keys.push('/system/org', '/system/energy-config');
  }
  // 仪表采集对所有运营角色开放
  if (isAdmin || isEnergyOfficer || isOrgManager) {
    keys.push('/system/instrument');
  }

  return keys;
}

/**
 * 判断用户是否有编辑权限（用于按钮级控制）
 * ADMIN 和 ENERGY_OFFICER 有数据录入权限
 * ORG_MANAGER 有审核和目标考核权限
 */
export function canEdit(): boolean {
  return hasRole('ADMIN', 'ENERGY_OFFICER', 'ORG_MANAGER');
}

export function canManageSystem(): boolean {
  return isAdmin();
}

export function canConfigureAlert(): boolean {
  return hasRole('ADMIN', 'ORG_MANAGER');
}

export function canManageTarget(): boolean {
  return hasRole('ADMIN', 'ORG_MANAGER');
}
