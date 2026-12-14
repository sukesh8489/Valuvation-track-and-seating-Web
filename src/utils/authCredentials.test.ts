/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { authenticateWithIdAndPass } from './authCredentials';

test('authenticates Staff with ID 1120@jsec and Pass 1120@_123', () => {
  const result = authenticateWithIdAndPass('1120@jsec', '1120@_123');
  assert.equal(result.success, true);
  assert.ok(result.user);
  assert.equal(result.user.email, '1120@jsec');
  assert.equal(result.user.role, 'Faculty Evaluator');
  assert.equal(result.user.collegeCode, 'JSEC');
  assert.equal(result.user.isAdmin, false);
});

test('handles case-insensitivity on Staff login ID', () => {
  const result = authenticateWithIdAndPass('1120@JSEC', '1120@_123');
  assert.equal(result.success, true);
  assert.equal(result.user?.collegeCode, 'JSEC');
});

test('authenticates Admin with ID 1120@admin and Pass 1120@_admin', () => {
  const result = authenticateWithIdAndPass('1120@admin', '1120@_admin');
  assert.equal(result.success, true);
  assert.ok(result.user);
  assert.equal(result.user.email, '1120@admin');
  assert.equal(result.user.role, 'Super Admin');
  assert.equal(result.user.isAdmin, true);
});

test('rejects incorrect passwords', () => {
  const wrongStaff = authenticateWithIdAndPass('1120@jsec', 'wrongpass');
  assert.equal(wrongStaff.success, false);
  assert.equal(wrongStaff.user, undefined);

  const wrongAdmin = authenticateWithIdAndPass('1120@admin', 'admin123');
  assert.equal(wrongAdmin.success, false);
});

test('rejects unrecognized IDs', () => {
  const unknown = authenticateWithIdAndPass('random@user', '1120@_123');
  assert.equal(unknown.success, false);
  assert.equal(unknown.user, undefined);
});
