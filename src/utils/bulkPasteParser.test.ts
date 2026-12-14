/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBulkSubjects,
  parseBulkStaff,
  parseBulkDepartments,
} from './bulkPasteParser';

test('parseBulkSubjects parses tab-separated and comma-separated rows', () => {
  const tsvInput = `
Sub Code\tSub Name\tDept\tCollege
CS3491\tArtificial Intelligence\tCSE\tJEC
IT3501\tFull Stack Development\tIT\tJEC
  `;
  const parsed = parseBulkSubjects(tsvInput, 'CSE', 'JEC');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].code, 'CS3491');
  assert.equal(parsed[0].name, 'Artificial Intelligence');
  assert.equal(parsed[0].dept, 'CSE');
  assert.equal(parsed[0].collegeCode, 'JEC');

  const commaInput = 'EC3552, VLSI Design, ECE, JSEC';
  const parsedComma = parseBulkSubjects(commaInput);
  assert.equal(parsedComma.length, 1);
  assert.equal(parsedComma[0].code, 'EC3552');
  assert.equal(parsedComma[0].name, 'VLSI Design');
  assert.equal(parsedComma[0].dept, 'ECE');
  assert.equal(parsedComma[0].collegeCode, 'JSEC');
});

test('parseBulkStaff parses faculty names, departments, and colleges', () => {
  const staffInput = `
Faculty Name\tDept\tCollege\tEmail
Dr. K. Raman\tCSE\tJEC\traman@jec.ac.in
S. Merlin Reena\tMCA\tJEC
Mrs. D.C. Subhashini\tBIOTECH\tJSEC
  `;
  const parsed = parseBulkStaff(staffInput);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].name, 'Dr. K. Raman');
  assert.equal(parsed[0].dept, 'CSE');
  assert.equal(parsed[0].collegeCode, 'JEC');
  assert.equal(parsed[0].email, 'raman@jec.ac.in');
  assert.equal(parsed[2].name, 'Mrs. D.C. Subhashini');
  assert.equal(parsed[2].dept, 'BIOTECH');
  assert.equal(parsed[2].collegeCode, 'JSEC');
});

test('parseBulkDepartments parses department codes and full names', () => {
  const deptInput = `
Dept Code\tFull Name\tCollege
AIDS\tArtificial Intelligence and Data Science\tJSEC
CYBER\tCyber Security\tJEC
  `;
  const parsed = parseBulkDepartments(deptInput, 'JEC');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].code, 'AIDS');
  assert.equal(parsed[0].name, 'Artificial Intelligence and Data Science');
  assert.equal(parsed[0].collegeCode, 'JSEC');

  const commaInput = 'MECH, CIVIL, EEE, ECE';
  const parsedList = parseBulkDepartments(commaInput, 'JIT');
  assert.equal(parsedList.length, 4);
  assert.equal(parsedList[0].code, 'MECH');
  assert.equal(parsedList[0].collegeCode, 'JIT');
});
