/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { UserProfile } from '../types/valuation';

export interface AuthResult {
  success: boolean;
  user?: UserProfile;
  message?: string;
}

export function authenticateWithIdAndPass(id: string, pass: string): AuthResult {
  const cleanId = String(id || '').trim().toLowerCase();
  const cleanPass = String(pass || '').trim();

  // 1. Staff Account: 1120@jsec / 1120@_123
  if (cleanId === '1120@jsec' && cleanPass === '1120@_123') {
    return {
      success: true,
      user: {
        id: 'staff-1120',
        name: 'Staff Evaluator',
        email: '1120@jsec',
        role: 'Faculty Evaluator',
        collegeCode: 'JSEC',
        dept: 'BIOTECH',
        isAdmin: false,
        avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Staff%20JSEC',
      },
    };
  }

  // 2. Admin Account: 1120@admin / 1120@_admin
  if (
    (cleanId === '1120@admin' && cleanPass === '1120@_admin') ||
    (cleanId === 'admin' && (cleanPass === '1120@_admin' || cleanPass === 'jaya@admin2026'))
  ) {
    return {
      success: true,
      user: {
        id: 'admin-1120',
        name: 'Valuation Administrator',
        email: '1120@admin',
        role: 'Super Admin',
        collegeCode: 'JEC',
        dept: 'CENTRAL VALUATION CONTROLLER',
        isAdmin: true,
        avatar: 'https://api.dicebear.com/7.x/initials/svg?seed=Admin%20Valuation',
      },
    };
  }

  return {
    success: false,
    message: 'Invalid ID or Password. Please check your credentials and try again.',
  };
}
