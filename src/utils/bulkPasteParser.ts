/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ParsedSubject {
  code: string;
  name: string;
  dept: string;
  collegeCode: string;
}

export interface ParsedStaff {
  name: string;
  dept: string;
  collegeCode: string;
  email?: string;
  designation?: string;
}

export interface ParsedDepartment {
  code: string;
  name: string;
  collegeCode: string;
}

/**
 * Splits lines and trims empty rows
 */
function getLines(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

/**
 * Splits a single row by tab (TSV), comma (CSV), or pipe (|)
 */
function splitRowCells(line: string): string[] {
  if (line.includes('\t')) {
    return line.split('\t').map((c) => c.trim());
  }
  if (line.includes('|')) {
    return line.split('|').map((c) => c.trim());
  }
  if (line.includes(',')) {
    return line.split(',').map((c) => c.trim());
  }
  // Fallback: split by multiple spaces or single dash
  if (line.includes(' - ')) {
    return line.split(' - ').map((c) => c.trim());
  }
  return [line];
}

/**
 * Parses raw copy-pasted text into structured Subject items
 * Format examples:
 * - "CS3491 \t Artificial Intelligence \t CSE \t JEC"
 * - "CS3491, Artificial Intelligence, CSE, JEC"
 * - "CS3491 - Artificial Intelligence" (uses defaultDept and defaultCollege)
 */
export function parseBulkSubjects(
  rawText: string,
  defaultDept = 'CSE',
  defaultCollege = 'JEC'
): ParsedSubject[] {
  const lines = getLines(rawText);
  const results: ParsedSubject[] = [];

  for (const line of lines) {
    // Skip headers if user copied table header
    const lower = line.toLowerCase();
    if (lower.includes('subject code') || lower.includes('code\tname') || lower.startsWith('sub code')) {
      continue;
    }

    const cells = splitRowCells(line);
    if (cells.length === 0) continue;

    const code = cells[0].toUpperCase().replace(/\s+/g, '-');
    const name = cells[1] || code;
    const dept = (cells[2] || defaultDept).toUpperCase();
    const collegeCode = (cells[3] || defaultCollege).toUpperCase();

    if (code) {
      results.push({ code, name, dept, collegeCode });
    }
  }

  return results;
}

/**
 * Parses raw copy-pasted text into structured Staff items
 * Format examples:
 * - "Dr. N. Senthil Kumar \t CSE \t JEC \t senthil@jec.ac.in \t Professor"
 * - "T. Radha Krishnan, AERO, JEC"
 */
export function parseBulkStaff(
  rawText: string,
  defaultDept = 'CSE',
  defaultCollege = 'JEC'
): ParsedStaff[] {
  const lines = getLines(rawText);
  const results: ParsedStaff[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes('staff name') || lower.includes('faculty name') || lower.startsWith('name\t')) {
      continue;
    }

    const cells = splitRowCells(line);
    if (cells.length === 0) continue;

    const name = cells[0];
    const dept = (cells[1] || defaultDept).toUpperCase();
    const collegeCode = (cells[2] || defaultCollege).toUpperCase();
    const email = cells[3] || undefined;
    const designation = cells[4] || 'Faculty Evaluator';

    if (name) {
      results.push({ name, dept, collegeCode, email, designation });
    }
  }

  return results;
}

/**
 * Parses raw copy-pasted text into structured Department items
 * Format examples:
 * - "AIDS \t Artificial Intelligence and Data Science \t JSEC"
 * - "CYBER \t Cyber Security"
 * - Or comma-separated codes: "CSE, IT, ECE, EEE, MECH, CIVIL"
 */
export function parseBulkDepartments(
  rawText: string,
  defaultCollege = 'JEC'
): ParsedDepartment[] {
  const lines = getLines(rawText);
  const results: ParsedDepartment[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes('department code') || lower.includes('dept code') || lower.startsWith('dept\t')) {
      continue;
    }

    // Check if line contains comma-separated department codes without full names
    if (!line.includes('\t') && !line.includes('|') && line.includes(',')) {
      const parts = line.split(',').map((p) => p.trim().toUpperCase()).filter(Boolean);
      for (const p of parts) {
        results.push({ code: p, name: `${p} Department`, collegeCode: defaultCollege });
      }
      continue;
    }

    const cells = splitRowCells(line);
    if (cells.length === 0) continue;

    const code = cells[0].toUpperCase();
    const name = cells[1] || `${code} Department`;
    const collegeCode = (cells[2] || defaultCollege).toUpperCase();

    if (code) {
      results.push({ code, name, collegeCode });
    }
  }

  return results;
}
