/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CatalogState, CatalogSubject } from '../types/valuation';
import { INITIAL_CATALOG } from '../data/initialCatalog';

// Fallback comprehensive subject dictionary for Central Valuation
const SUBJECT_NAME_MAP: Record<string, string> = {
  // JEC
  'OAE351-AM': 'Aircraft Maintenance & Operations',
  'CS25C11-OS': 'Operating Systems Principles',
  'EE3001-UCE': 'Utilization of Electrical Energy',
  'EE3503-CS': 'Control Systems Engineering',
  'EE25302-ECA': 'Electronic Circuits & Analysis',
  'CS301-DE': 'Digital Electronics Fundamentals',
  'OHS351-ECE': 'Professional English & Communication',
  'EC3552-VCD': 'VLSI & Circuit Design',
  'EC25C04-SS': 'Signals & Systems Analysis',
  'CE3701-EC&VE': 'Estimation, Costing & Valuation Engineering',
  'CE25CO2-FM': 'Fluid Mechanics & Machinery',
  'CE2502-SA1': 'Structural Analysis I',
  'CE3005-SOM': 'Strength of Materials',
  'GE3752-TQM': 'Total Quality Management',
  'AG25C01': 'Agricultural Engineering Systems',
  'TT3591-TT': 'Textile Technology Principles',
  'TT3751-AHFM': 'Advanced High Functional Materials',
  'AE3701-AM': 'Aerodynamics & Flight Dynamics',
  'CE25301-SOM': 'Strength of Materials for Electronics',
  'CS25007-OOPS': 'Object Oriented Programming with Java',
  'CEC337-DSP': 'Digital Signal Processing',
  'GE3751-POM': 'Principles of Management',
  'CS3491-AI': 'Artificial Intelligence & Machine Learning',
  'CS3591': 'Computer Networks Architecture',
  'CS3551': 'Distributed Systems Principles',
  'IT3601': 'Cloud Computing & Virtualization',
  'EC3602': 'Wireless Communication Networks',

  // JSEC
  'PY3702-BPPK': 'Bioprocess Plant & Kinetics',
  'PY3012-BST': 'Biostatistics & Research Methodology',
  'BT3552-IM': 'Immunotechnology & Microbiology',
  'CBT333-TE': 'Tissue Engineering & Genetics',
  'BT25305-CB': 'Cell Biology & Biochemistry',
  'PY25303-PC': 'Pharmaceutical Chemistry',
  'BT3551-BPP': 'Bioprocess Principles & Applications',
  'PY3502-UOPI': 'Unit Operations in Pharmaceutical Industry',
  'CW3551-DIS': 'Distributed Information Systems',
  'CS25C09-JP': 'Java Programming & Enterprise Frameworks',
  'CCS334-BDA': 'Big Data Analytics & Hadoop',
  'GE3791-HVE': 'Human Values & Professional Ethics',
  'OBT354-FCMB': 'Fundamentals of Cellular & Molecular Biology',
  'BM3551-ES&IOT': 'Embedded Systems & IoT in Healthcare',
  'BM3591-BTE': 'Bio-Telemetry & Clinical Equipment',
  'CBM351-HPM': 'Hospital Planning & Biomedical Management',

  // JIT & JCET
  'FD3502-FA': 'Food Analysis & Quality Control',
  'FD3501-FP': 'Food Processing Principles & Preservation',
  'GE3792-IM': 'Industrial Management & Economics',
};

/**
 * Returns the full human-readable subject name for any subject code.
 */
export function getSubjectFullName(code: string, catalog?: CatalogState): string {
  if (!code) return '';
  const cleanCode = code.trim().toUpperCase();

  // 1. Check in catalog subjects if provided
  if (catalog && catalog.subjects) {
    const match = catalog.subjects.find(
      (s) => s.code.toUpperCase() === cleanCode || cleanCode.startsWith(s.code.toUpperCase())
    );
    if (match && match.name) return match.name;
  }

  // 2. Check static fallback map
  if (SUBJECT_NAME_MAP[cleanCode]) {
    return SUBJECT_NAME_MAP[cleanCode];
  }

  // 3. Check partial match in static map (e.g. without suffix)
  for (const [key, name] of Object.entries(SUBJECT_NAME_MAP)) {
    if (cleanCode.includes(key) || key.includes(cleanCode)) {
      return name;
    }
  }

  // 4. Default: Humanized fallback
  return cleanCode;
}

/**
 * Formats a subject code and its full name for high-clarity display.
 */
export function formatSubjectWithFullName(code: string, catalog?: CatalogState): {
  code: string;
  name: string;
  combined: string;
} {
  const name = getSubjectFullName(code, catalog);
  const combined = name && name !== code ? `${code} — ${name}` : code;
  return { code, name, combined };
}
