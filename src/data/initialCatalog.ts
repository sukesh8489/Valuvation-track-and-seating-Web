/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CatalogState } from '../types/valuation';

export const INITIAL_CATALOG: CatalogState = {
  departments: [
    // JEC
    { id: 'dept-jec-aero', code: 'AERO', name: 'Aeronautical Engineering', collegeCode: 'JEC' },
    { id: 'dept-jec-mca', code: 'MCA', name: 'Master of Computer Applications', collegeCode: 'JEC' },
    { id: 'dept-jec-eee', code: 'EEE', name: 'Electrical & Electronics Engineering', collegeCode: 'JEC' },
    { id: 'dept-jec-eng', code: 'ENGLISH', name: 'Department of English', collegeCode: 'JEC' },
    { id: 'dept-jec-ece', code: 'ECE', name: 'Electronics & Communication Engineering', collegeCode: 'JEC' },
    { id: 'dept-jec-civil', code: 'CIVIL', name: 'Civil Engineering', collegeCode: 'JEC' },
    { id: 'dept-jec-textile', code: 'TEXTILE', name: 'Textile Technology', collegeCode: 'JEC' },
    { id: 'dept-jec-it', code: 'IT', name: 'Information Technology', collegeCode: 'JEC' },
    { id: 'dept-jec-cse', code: 'CSE', name: 'Computer Science and Engineering', collegeCode: 'JEC' },

    // JSEC
    { id: 'dept-jsec-biotech', code: 'BIOTECH', name: 'Biotechnology', collegeCode: 'JSEC' },
    { id: 'dept-jsec-aids', code: 'AIDS', name: 'Artificial Intelligence & Data Science', collegeCode: 'JSEC' },
    { id: 'dept-jsec-bme', code: 'BME', name: 'Biomedical Engineering', collegeCode: 'JSEC' },

    // JCET
    { id: 'dept-jcet-civil', code: 'CIVIL', name: 'Civil Engineering', collegeCode: 'JCET' },
    { id: 'dept-jcet-mech', code: 'MECH', name: 'Mechanical Engineering', collegeCode: 'JCET' },

    // JIT
    { id: 'dept-jit-food', code: 'FOOD TECH', name: 'Food Technology', collegeCode: 'JIT' },
    { id: 'dept-jit-mech', code: 'MECH', name: 'Mechanical Engineering', collegeCode: 'JIT' },
  ],

  subjects: [
    // JEC Subjects from valuation sheet
    { id: 'sub-1', code: 'OAE351-AM', name: 'Aircraft Maintenance & Operations', dept: 'AERO', collegeCode: 'JEC' },
    { id: 'sub-2', code: 'CS25C11-OS', name: 'Operating Systems Principles', dept: 'MCA', collegeCode: 'JEC' },
    { id: 'sub-3', code: 'EE3001-UCE', name: 'Utilization of Electrical Energy', dept: 'EEE', collegeCode: 'JEC' },
    { id: 'sub-4', code: 'EE3503-CS', name: 'Control Systems Engineering', dept: 'EEE', collegeCode: 'JEC' },
    { id: 'sub-5', code: 'EE25302-ECA', name: 'Electronic Circuits & Analysis', dept: 'EEE', collegeCode: 'JEC' },
    { id: 'sub-6', code: 'CS301-DE', name: 'Digital Electronics Fundamentals', dept: 'EEE', collegeCode: 'JEC' },
    { id: 'sub-7', code: 'OHS351-ECE', name: 'Professional English & Communication', dept: 'ENGLISH', collegeCode: 'JEC' },
    { id: 'sub-8', code: 'EC3552-VCD', name: 'VLSI & Circuit Design', dept: 'ECE', collegeCode: 'JEC' },
    { id: 'sub-9', code: 'EC25C04-SS', name: 'Signals & Systems Analysis', dept: 'ECE', collegeCode: 'JEC' },
    { id: 'sub-10', code: 'CE3701-EC&VE', name: 'Estimation, Costing & Valuation', dept: 'CIVIL', collegeCode: 'JEC' },
    { id: 'sub-11', code: 'CE25CO2-FM', name: 'Fluid Mechanics & Machinery', dept: 'CIVIL', collegeCode: 'JEC' },
    { id: 'sub-12', code: 'CE2502-SA1', name: 'Structural Analysis I', dept: 'CIVIL', collegeCode: 'JEC' },
    { id: 'sub-13', code: 'CE3005-SOM', name: 'Strength of Materials', dept: 'CIVIL', collegeCode: 'JEC' },
    { id: 'sub-14', code: 'GE3752-TQM', name: 'Total Quality Management', dept: 'CIVIL', collegeCode: 'JEC' },
    { id: 'sub-15', code: 'AG25C01', name: 'Agricultural Engineering Systems', dept: 'CIVIL', collegeCode: 'JEC' },
    { id: 'sub-16', code: 'TT3591-TT', name: 'Textile Technology Principles', dept: 'TEXTILE', collegeCode: 'JEC' },
    { id: 'sub-17', code: 'TT3751-AHFM', name: 'Advanced High Functional Materials', dept: 'TEXTILE', collegeCode: 'JEC' },
    { id: 'sub-18', code: 'AE3701-AM', name: 'Aerodynamics & Flight Dynamics', dept: 'AERO', collegeCode: 'JEC' },
    { id: 'sub-19', code: 'CE25301-SOM', name: 'Strength of Materials for Electronics', dept: 'ECE', collegeCode: 'JEC' },
    { id: 'sub-20', code: 'CS25007-OOPS', name: 'Object Oriented Programming with Java', dept: 'IT', collegeCode: 'JEC' },
    { id: 'sub-21', code: 'CEC337-DSP', name: 'Digital Signal Processing', dept: 'ECE', collegeCode: 'JEC' },
    { id: 'sub-22', code: 'GE3751-POM', name: 'Principles of Management', dept: 'ECE', collegeCode: 'JEC' },
    { id: 'sub-23', code: 'CS3491-AI', name: 'Artificial Intelligence & Machine Learning', dept: 'CSE', collegeCode: 'JEC' },

    // JSEC Subjects from valuation sheet
    { id: 'sub-24', code: 'PY3702-BPPK', name: 'Bioprocess Plant & Kinetics', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-25', code: 'PY3012-BST', name: 'Biostatistics & Research Methods', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-26', code: 'BT3552-IM', name: 'Immunotechnology & Microbiology', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-27', code: 'CBT333-TE', name: 'Tissue Engineering & Genetics', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-28', code: 'BT25305-CB', name: 'Cell Biology & Biochemistry', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-29', code: 'PY25303-PC', name: 'Pharmaceutical Chemistry', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-30', code: 'BT3551-BPP', name: 'Bioprocess Principles', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-31', code: 'PY3502-UOPI', name: 'Unit Operations in Pharma', dept: 'BIOTECH', collegeCode: 'JSEC' },
    { id: 'sub-32', code: 'CW3551-DIS', name: 'Distributed Information Systems', dept: 'AIDS', collegeCode: 'JSEC' },
    { id: 'sub-33', code: 'CS25C09-JP', name: 'Java Programming & Frameworks', dept: 'AIDS', collegeCode: 'JSEC' },
    { id: 'sub-34', code: 'CCS334-BDA', name: 'Big Data Analytics', dept: 'AIDS', collegeCode: 'JSEC' },
    { id: 'sub-35', code: 'GE3791-HVE', name: 'Human Values & Ethics', dept: 'AIDS', collegeCode: 'JSEC' },
    { id: 'sub-36', code: 'OBT354-FCMB', name: 'Fundamentals of Cellular & Mol Bio', dept: 'BME', collegeCode: 'JSEC' },
    { id: 'sub-37', code: 'BM3551-ES&IOT', name: 'Embedded Systems & IoT in Healthcare', dept: 'BME', collegeCode: 'JSEC' },
    { id: 'sub-38', code: 'BM3591-BTE', name: 'Bio-Telemetry & Equipment', dept: 'BME', collegeCode: 'JSEC' },
    { id: 'sub-39', code: 'CBM351-HPM', name: 'Hospital Planning & Management', dept: 'BME', collegeCode: 'JSEC' },

    // JIT Subjects
    { id: 'sub-40', code: 'FD3502-FA', name: 'Food Analysis & Quality Control', dept: 'FOOD TECH', collegeCode: 'JIT' },
    { id: 'sub-41', code: 'FD3501-FP', name: 'Food Processing Principles', dept: 'FOOD TECH', collegeCode: 'JIT' },
    { id: 'sub-42', code: 'GE3792-IM', name: 'Industrial Management', dept: 'MECH', collegeCode: 'JIT' },
  ],

  staff: [
    // JEC Staff
    { id: 'st-1', name: 'T.RADHA KRISHNAN', dept: 'AERO', collegeCode: 'JEC', email: 'radhakrishnan.aero@jec.ac.in', designation: 'Associate Professor' },
    { id: 'st-2', name: 'S.MERLIN REENA', dept: 'MCA', collegeCode: 'JEC', email: 'merlin.mca@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-3', name: 'V.KUMARASWAMY', dept: 'EEE', collegeCode: 'JEC', email: 'kumaraswamy.eee@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-4', name: 'Mrs. M.MAHESHWARI', dept: 'ENGLISH', collegeCode: 'JEC', email: 'maheshwari.eng@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-5', name: 'S.AMUTHA', dept: 'ECE', collegeCode: 'JEC', email: 'amutha.ece@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-6', name: 'B.BAGHYALAKSHMI', dept: 'ECE', collegeCode: 'JEC', email: 'baghyalakshmi.ece@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-7', name: 'S.SAROJINI', dept: 'CIVIL', collegeCode: 'JEC', email: 'sarojini.civil@jec.ac.in', designation: 'Associate Professor' },
    { id: 'st-8', name: 'G.SUREKA', dept: 'TEXTILE', collegeCode: 'JEC', email: 'sureka.textile@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-9', name: 'Dr. GIRIDHARAN', dept: 'AERO', collegeCode: 'JEC', email: 'giridharan.aero@jec.ac.in', designation: 'Professor & Head' },
    { id: 'st-10', name: 'P.MOHANRAJ', dept: 'ECE', collegeCode: 'JEC', email: 'mohanraj.ece@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-11', name: 'T.KANMANI', dept: 'IT', collegeCode: 'JEC', email: 'kanmani.it@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-12', name: 'V.JAYAPRAKASH', dept: 'ECE', collegeCode: 'JEC', email: 'jayaprakash.ece@jec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-13', name: 'Dr. N. SENTHIL KUMAR', dept: 'CSE', collegeCode: 'JEC', email: 'senthil.cse@jec.ac.in', designation: 'Professor' },

    // JSEC Staff
    { id: 'st-14', name: 'Mrs. D.C. SUBHASHINI', dept: 'BIOTECH', collegeCode: 'JSEC', email: 'subhashini.biotech@jsec.ac.in', designation: 'Associate Professor' },
    { id: 'st-15', name: 'Mr. J.SEBASTIN', dept: 'BIOTECH', collegeCode: 'JSEC', email: 'sebastin.biotech@jsec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-16', name: 'J.MONISHA', dept: 'AIDS', collegeCode: 'JSEC', email: 'monisha.aids@jsec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-17', name: 'K.NANDHINI', dept: 'AIDS', collegeCode: 'JSEC', email: 'nandhini.aids@jsec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-18', name: 'Dr. J.PORKODI', dept: 'BME', collegeCode: 'JSEC', email: 'porkodi.bme@jsec.ac.in', designation: 'Professor' },
    { id: 'st-19', name: 'U.BEULAH', dept: 'BME', collegeCode: 'JSEC', email: 'beulah.bme@jsec.ac.in', designation: 'Assistant Professor' },
    { id: 'st-20', name: 'S.DIVYA', dept: 'BME', collegeCode: 'JSEC', email: 'divya.bme@jsec.ac.in', designation: 'Assistant Professor' },

    // JIT Staff
    { id: 'st-21', name: 'R.SRIDHAR', dept: 'FOOD TECH', collegeCode: 'JIT', email: 'sridhar.food@jit.ac.in', designation: 'Associate Professor' },
    { id: 'st-22', name: 'R.MOHANDOSS', dept: 'MECH', collegeCode: 'JIT', email: 'mohandoss.mech@jit.ac.in', designation: 'Assistant Professor' },
  ],
};
