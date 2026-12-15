/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSXStyle from 'xlsx-js-style';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { COLLEGES } from '../data/initialData';
import { DailyValuationDay } from '../types/valuation';
import { calculateCollegeSubtotal, calculateDayOverallSummary } from './valuationCalculations';
import { getSubjectFullName } from './subjectLookup';

// Resolve CJS/ESM interop safely for xlsx-js-style
const XLSX: typeof XLSXStyle =
  (XLSXStyle as unknown as { default?: typeof XLSXStyle }).default || XLSXStyle;

// Logo Preload Cache for PDF and Word Exports
let cachedCollegeLogoBase64: string | null = null;
let cachedNaacLogoBase64: string | null = null;

async function getBase64Image(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) return null;
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeUniqueSheetName(wb: XLSXStyle.WorkBook, rawName: string): string {
  const cleaned = String(rawName || 'Sheet')
    .replace(/[:\\/?*[\]]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
  const base = (cleaned || 'Sheet').slice(0, 31);
  const existing = new Set(wb.SheetNames.map((n) => n.toLowerCase()));
  if (!existing.has(base.toLowerCase())) return base;

  let counter = 2;
  while (counter < 1000) {
    const suffix = ` (${counter})`;
    const candidate = `${base.slice(0, Math.max(1, 31 - suffix.length))}${suffix}`;
    if (!existing.has(candidate.toLowerCase())) return candidate;
    counter += 1;
  }
  return `Sheet_${Date.now().toString().slice(-6)}`;
}

async function preloadLogos() {
  if (!cachedCollegeLogoBase64) {
    cachedCollegeLogoBase64 = await getBase64Image('/assets/aistudio/APP_LOGO_6a590bd5.jpeg');
  }
  if (!cachedNaacLogoBase64) {
    cachedNaacLogoBase64 = await getBase64Image('/assets/aistudio/download_b0ce2eb9.jpg');
  }
}

preloadLogos();

const formatSubjectCodesOnly = (codes: string[]) =>
  codes.filter(Boolean).join(', ') || '-';

const formatSubjectNamesOnly = (codes: string[]) => {
  const names = codes
    .map((c) => {
      const fn = getSubjectFullName(c);
      return fn && fn !== c ? fn : '';
    })
    .filter(Boolean);
  return names.length > 0 ? names.join('; ') : '-';
};

/**
 * Appends a formatted valuation worksheet for a specific day into an Excel workbook using xlsx-js-style.
 */
function appendDayWorksheet(wb: XLSXStyle.WorkBook, dayData: DailyValuationDay): void {
  const summary = calculateDayOverallSummary(
    dayData.records,
    dayData.attendance,
    dayData.previousCumulativeTotal
  );

  const rows: (string | number)[][] = [];
  const headerRows: number[] = [];
  const subHeaderRows: number[] = [];
  const collegeTitleRows: number[] = [];
  const subtotalRows: number[] = [];

  // 1. Header rows
  rows.push(['[ COLLEGE SEAL ]   JAYA SAKTHI CENTRAL VALUATION   [ NAAC "A" GRADE SEAL ]']);
  rows.push([dayData.examTitle || 'CENTRAL VALUATION - FACULTY EVALUATION DETAILS']);
  rows.push(['Jaya Educational Trust • Accredited with NAAC "A" Grade • Approved by AICTE, Affiliated to Anna University']);
  rows.push(['', '', '', '', '', '', 'Date: ' + dayData.dateFormatted]);
  rows.push([]);

  // 2. College Wise Examiners Attendance Summary
  collegeTitleRows.push(rows.length);
  rows.push(['COLLEGE WISE EXAMINERS LIST']);
  subHeaderRows.push(rows.length);
  rows.push([
    'COLLEGE',
    'TOTAL ASSIGNED',
    'PRESENT',
    'ABSENT',
    'REMARKS',
  ]);

  dayData.attendance.forEach((att) => {
    rows.push([
      att.collegeCode,
      att.totalAssigned,
      att.present,
      att.absent,
      att.remarks || (att.absent === 0 ? 'Nil' : `${att.absent} Absent`),
    ]);
  });

  subtotalRows.push(rows.length);
  rows.push([
    'TOTAL',
    summary.examinersTotal,
    summary.examinersPresent,
    summary.examinersAbsent,
    summary.examinersAbsent === 0 ? 'Full Attendance' : 'Absentees Followed Up',
  ]);
  rows.push(['Note: ' + (dayData.academicNote || 'Allocated Staff according to their Academic Schedule to Avoid Absentees.')]);
  rows.push([]);

  // 3. College-Wise Valuation Tables
  COLLEGES.forEach((college) => {
    const collegeRecords = dayData.records.filter((r) => r.collegeCode === college.code);
    const subtotal = calculateCollegeSubtotal(dayData.records, college.code);

    collegeTitleRows.push(rows.length);
    rows.push([`COLLEGE : ${college.fullName.toUpperCase()} (${college.code})`]);
    headerRows.push(rows.length);
    rows.push([
      'S.NO',
      'DEPT',
      'FACULTY NAME',
      'SUBJECT CODE',
      'SUBJECT NAME',
      'PAPER ISSUED',
      'PAPER CORRECTED',
      'TIME IN',
      'TIME OUT',
      'REMARKS',
    ]);

    if (collegeRecords.length === 0 || (collegeRecords.length === 1 && collegeRecords[0].facultyName === 'NIL')) {
      rows.push(['1', 'ALL', 'NIL', '-', '-', 0, 0, '-', '-', 'No valuation today']);
    } else {
      collegeRecords.forEach((r, idx) => {
        rows.push([
          idx + 1,
          r.dept,
          r.facultyName,
          formatSubjectCodesOnly(r.subjectCodes),
          formatSubjectNamesOnly(r.subjectCodes),
          r.paperIssued,
          r.paperCorrected,
          r.timeIn || '-',
          r.timeOut || '-',
          r.remarks || '',
        ]);
      });
    }

    // Subtotal Row
    subtotalRows.push(rows.length);
    rows.push([
      '',
      '',
      '',
      '',
      'TOTAL',
      subtotal.totalIssued,
      subtotal.totalCorrected,
      '',
      '',
      `${subtotal.completionRate}% Done`,
    ]);
    rows.push([]);
  });

  // 4. Overall Cumulative Summary Block (Centered & Minimalist matching PDF)
  const summaryHeaderRowIdx = rows.length;
  rows.push(['CUMULATIVE VALUATION SUMMARY', '', '', '', '', 'TOTAL COUNT', '', '', '', '']);

  const todaySummaryRowIdx = rows.length;
  rows.push([
    `TOTAL PAPERS CORRECTED TODAY (${dayData.dateFormatted})`,
    '',
    '',
    '',
    '',
    `${summary.totalCorrectedToday} / ${summary.totalIssuedToday} (${summary.completionPercentage}% Completed)`,
    '',
    '',
    '',
    '',
  ]);

  const prevCumulativeRowIdx = rows.length;
  rows.push([
    'PREVIOUS CUMULATIVE TILL DATE',
    '',
    '',
    '',
    '',
    `${summary.previousCumulative} scripts`,
    '',
    '',
    '',
    '',
  ]);

  const grandTotalRowIdx = rows.length;
  rows.push([
    'GRAND TOTAL CUMULATIVE PAPERS',
    '',
    '',
    '',
    '',
    `${summary.totalCumulative} scripts`,
    '',
    '',
    '',
    '',
  ]);

  rows.push([]);
  rows.push([]);

  // 5. Signatures
  const signatureRowIdx = rows.length;
  rows.push([
    dayData.campOfficer || 'CAMP OFFICER CENTRAL VALUATION',
    '',
    '',
    '',
    '',
    '',
    '',
    dayData.director || 'DIRECTOR (ACAD)',
    '',
    '',
  ]);

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Merge title and summary cells for clean executive formatting
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 9 } },
    { s: { r: summaryHeaderRowIdx, c: 0 }, e: { r: summaryHeaderRowIdx, c: 4 } },
    { s: { r: summaryHeaderRowIdx, c: 5 }, e: { r: summaryHeaderRowIdx, c: 9 } },
    { s: { r: todaySummaryRowIdx, c: 0 }, e: { r: todaySummaryRowIdx, c: 4 } },
    { s: { r: todaySummaryRowIdx, c: 5 }, e: { r: todaySummaryRowIdx, c: 9 } },
    { s: { r: prevCumulativeRowIdx, c: 0 }, e: { r: prevCumulativeRowIdx, c: 4 } },
    { s: { r: prevCumulativeRowIdx, c: 5 }, e: { r: prevCumulativeRowIdx, c: 9 } },
    { s: { r: grandTotalRowIdx, c: 0 }, e: { r: grandTotalRowIdx, c: 4 } },
    { s: { r: grandTotalRowIdx, c: 5 }, e: { r: grandTotalRowIdx, c: 9 } },
    { s: { r: signatureRowIdx, c: 0 }, e: { r: signatureRowIdx, c: 3 } },
    { s: { r: signatureRowIdx, c: 7 }, e: { r: signatureRowIdx, c: 9 } },
  ];

  // Helper to apply cell style safely
  const applyStyle = (r: number, c: number, style: Record<string, unknown>) => {
    const addr = XLSX.utils.encode_cell({ r, c });
    if (!ws[addr]) {
      ws[addr] = { t: 's', v: '' };
    }
    (ws[addr] as Record<string, unknown>).s = style;
  };

  const thinBorder = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } },
  };

  // Style top banner rows
  for (let c = 0; c <= 9; c++) {
    applyStyle(0, c, {
      font: { name: 'Calibri', sz: 14, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '1E3A8A' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    });
    applyStyle(1, c, {
      font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '1E3A8A' } },
      fill: { fgColor: { rgb: 'EFF6FF' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    });
    applyStyle(2, c, {
      font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '334155' } },
      alignment: { horizontal: 'center', vertical: 'center' },
    });
  }

  // Style college section headers
  collegeTitleRows.forEach((r) => {
    for (let c = 0; c <= 9; c++) {
      applyStyle(r, c, {
        font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '1E3A8A' } },
        fill: { fgColor: { rgb: 'F1F5F9' } },
        alignment: { horizontal: 'left', vertical: 'center' },
      });
    }
  });

  // Style table header rows
  subHeaderRows.forEach((r) => {
    for (let c = 0; c <= 4; c++) {
      applyStyle(r, c, {
        font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '334155' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: thinBorder,
      });
    }
  });

  headerRows.forEach((r) => {
    for (let c = 0; c <= 9; c++) {
      applyStyle(r, c, {
        font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1E3A8A' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: thinBorder,
      });
    }
  });

  // Style subtotals
  subtotalRows.forEach((r) => {
    for (let c = 0; c <= 9; c++) {
      applyStyle(r, c, {
        font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '0F172A' } },
        fill: { fgColor: { rgb: 'F8FAFC' } },
        border: thinBorder,
      });
    }
  });

  // Style Summary Header Row (Navy Blue Box matching PDF)
  for (let c = 0; c <= 9; c++) {
    applyStyle(summaryHeaderRowIdx, c, {
      font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
      fill: { fgColor: { rgb: '1E3A8A' } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: thinBorder,
    });
  }

  // Style Summary Data Rows (Centered)
  [todaySummaryRowIdx, prevCumulativeRowIdx, grandTotalRowIdx].forEach((r) => {
    for (let c = 0; c <= 9; c++) {
      applyStyle(r, c, {
        font: { name: 'Calibri', sz: 10.5, bold: true, color: { rgb: '1E3A8A' } },
        fill: { fgColor: { rgb: 'F8FAFC' } },
        alignment: { horizontal: 'center', vertical: 'center' },
        border: thinBorder,
      });
    }
  });

  // Signature row styling
  applyStyle(signatureRowIdx, 0, {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '334155' } },
    alignment: { horizontal: 'left', vertical: 'center' },
  });
  applyStyle(signatureRowIdx, 7, {
    font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: '334155' } },
    alignment: { horizontal: 'center', vertical: 'center' },
  });

  const rowHeights: { hpt?: number }[] = [];
  rowHeights[0] = { hpt: 24 };
  rowHeights[1] = { hpt: 20 };
  rowHeights[summaryHeaderRowIdx] = { hpt: 24 };
  rowHeights[todaySummaryRowIdx] = { hpt: 24 };
  rowHeights[prevCumulativeRowIdx] = { hpt: 24 };
  rowHeights[grandTotalRowIdx] = { hpt: 24 };
  ws['!rows'] = rowHeights;

  // Set column widths with enough space for camp officer signature title
  ws['!cols'] = [
    { wch: 10 }, // S.NO
    { wch: 14 }, // DEPT
    { wch: 28 }, // FACULTY NAME
    { wch: 20 }, // SUBJECT CODE
    { wch: 38 }, // SUBJECT NAME
    { wch: 16 }, // PAPER ISSUED
    { wch: 18 }, // PAPER CORRECTED
    { wch: 14 }, // TIME IN
    { wch: 14 }, // TIME OUT
    { wch: 24 }, // REMARKS
  ];

  const sheetName = sanitizeUniqueSheetName(wb, dayData.tabLabel || dayData.dateFormatted || dayData.date);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
}

/**
 * Generates and downloads a styled Excel workbook (.xlsx) for a single day.
 */
export function exportToExcel(dayData: DailyValuationDay): void {
  const wb = XLSX.utils.book_new();
  appendDayWorksheet(wb, dayData);
  XLSX.writeFile(wb, `Central_Valuation_${dayData.dateFormatted}.xlsx`);
}

/**
 * Generates and downloads a multi-sheet Excel workbook (.xlsx) containing valuation reports for each date in the specified range.
 */
export function exportRangeToExcel(allDays: DailyValuationDay[], fromDate: string, toDate: string): boolean {
  const wb = XLSX.utils.book_new();

  const filteredDays = allDays
    .filter((d) => d.date >= fromDate && d.date <= toDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  if (filteredDays.length === 0) {
    return false;
  }

  filteredDays.forEach((dayData) => {
    appendDayWorksheet(wb, dayData);
  });

  const rangeFilename = `Central_Valuation_Range_${fromDate}_to_${toDate}.xlsx`;
  XLSX.writeFile(wb, rangeFilename);
  return true;
}

/**
 * Generates and downloads an official high-resolution PDF report
 * using jsPDF and autoTable, with minimalist even-aligned summary and logos.
 */
export async function exportToPdf(dayData: DailyValuationDay): Promise<void> {
  await preloadLogos();

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const summary = calculateDayOverallSummary(
    dayData.records,
    dayData.attendance,
    dayData.previousCumulativeTotal
  );

  // Header Background
  doc.setFillColor(30, 58, 138); // Deep Navy
  doc.rect(0, 0, 297, 22, 'F');

  // Embed College Logo & NAAC Logo
  if (cachedCollegeLogoBase64) {
    try {
      doc.addImage(cachedCollegeLogoBase64, 'JPEG', 14, 2, 18, 18);
    } catch {}
  }

  if (cachedNaacLogoBase64) {
    try {
      doc.addImage(cachedNaacLogoBase64, 'JPEG', 265, 2, 18, 18);
    } catch {}
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('JAYA SAKTHI CENTRAL VALUATION', 148.5, 7, { align: 'center' });
  doc.setFontSize(8);
  doc.setTextColor(254, 240, 138);
  doc.text('Jaya Educational Trust • NAAC "A" Grade Accredited Institution', 148.5, 12, { align: 'center' });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(255, 255, 255);
  doc.text(`${dayData.examTitle} | VALUATION DATE: ${dayData.dateFormatted}`, 148.5, 17.5, { align: 'center' });

  // Examiners Count Bar
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('DAILY CENTRAL VALUATION EXAMINERS ATTENDANCE', 14, 28);

  const attendanceData = dayData.attendance.map((att) => [
    att.collegeCode,
    String(att.totalAssigned),
    String(att.present),
    String(att.absent),
    att.remarks || (att.absent === 0 ? 'Full Present' : `${att.absent} Absent`),
  ]);

  attendanceData.push([
    'TOTAL',
    String(summary.examinersTotal),
    String(summary.examinersPresent),
    String(summary.examinersAbsent),
    'Allocated according to academic schedule',
  ]);

  autoTable(doc, {
    startY: 31,
    head: [['COLLEGE', 'TOTAL EXAMINERS', 'PRESENT', 'ABSENT', 'REMARKS']],
    body: attendanceData,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2, textColor: [30, 41, 59] },
    headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });

  let currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;

  // Render each college table
  COLLEGES.forEach((college) => {
    const collegeRecords = dayData.records.filter((r) => r.collegeCode === college.code);
    const subtotal = calculateCollegeSubtotal(dayData.records, college.code);

    if (currentY > 175) {
      doc.addPage();
      currentY = 16;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(30, 58, 138);
    doc.text(`COLLEGE : ${college.fullName.toUpperCase()} (${college.code})`, 14, currentY);
    currentY += 3;

    const tableRows = (collegeRecords.length === 0 || (collegeRecords.length === 1 && collegeRecords[0].facultyName === 'NIL'))
      ? [['1', 'ALL', 'NIL (No Valuation Today)', '-', '-', '0', '0', '-', '-', 'Nil']]
      : collegeRecords.map((r, i) => [
          String(i + 1),
          r.dept,
          r.facultyName,
          formatSubjectCodesOnly(r.subjectCodes),
          formatSubjectNamesOnly(r.subjectCodes),
          String(r.paperIssued),
          String(r.paperCorrected),
          r.timeIn || '-',
          r.timeOut || '-',
          r.remarks || '',
        ]);

    tableRows.push([
      '',
      '',
      'COLLEGE SUB-TOTAL',
      '',
      '',
      String(subtotal.totalIssued),
      String(subtotal.totalCorrected),
      '',
      '',
      `${subtotal.completionRate}% Completed`,
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [
        [
          'S.NO',
          'DEPT',
          'FACULTY NAME',
          'SUBJECT CODE',
          'SUBJECT NAME',
          'PAPER ISSUED',
          'PAPER CORRECTED',
          'TIME IN',
          'TIME OUT',
          'REMARKS',
        ],
      ],
      body: tableRows,
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 2, textColor: [15, 23, 42] },
      headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 10 },
        1: { cellWidth: 16 },
        2: { cellWidth: 38 },
        3: { cellWidth: 28 },
        4: { cellWidth: 56 },
        5: { cellWidth: 20, halign: 'center' },
        6: { cellWidth: 22, halign: 'center' },
        7: { cellWidth: 18, halign: 'center' },
        8: { cellWidth: 18, halign: 'center' },
        9: { cellWidth: 43 },
      },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  });

  // Minimalist, Even-Aligned Summary Table
  if (currentY > 158) {
    doc.addPage();
    currentY = 20;
  }

  const summaryPdfData = [
    [`TOTAL PAPERS CORRECTED TODAY (${dayData.dateFormatted})`, `${summary.totalCorrectedToday} / ${summary.totalIssuedToday} (${summary.completionPercentage}% Completed)`],
    ['PREVIOUS CUMULATIVE TILL DATE', `${summary.previousCumulative} scripts`],
    ['GRAND TOTAL CUMULATIVE PAPERS', `${summary.totalCumulative} scripts`],
  ];

  autoTable(doc, {
    startY: currentY,
    head: [['CUMULATIVE VALUATION SUMMARY', 'TOTAL COUNT']],
    body: summaryPdfData,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59], halign: 'center' },
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { cellWidth: 140, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 129, halign: 'center', fontStyle: 'bold', textColor: [30, 58, 138] },
    },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 16;

  // Signatures
  doc.setTextColor(71, 85, 105);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text(dayData.campOfficer || 'CAMP OFFICER CENTRAL VALUATION', 30, currentY);
  doc.text(dayData.director || 'DIRECTOR (ACAD)', 210, currentY);

  doc.save(`Central_Valuation_Report_${dayData.dateFormatted}.pdf`);
}

/**
 * Generates and downloads a rich, formatted Word document (.doc)
 * compatible with MS Word and Google Docs, with logos and summary counts.
 */
export async function exportToWord(dayData: DailyValuationDay): Promise<void> {
  await preloadLogos();

  const summary = calculateDayOverallSummary(
    dayData.records,
    dayData.attendance,
    dayData.previousCumulativeTotal
  );

  let htmlContent = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>Central Valuation Report - ${escapeHtml(dayData.dateFormatted)}</title>
      <style>
        body { font-family: 'Calibri', 'Segoe UI', Arial, sans-serif; font-size: 11pt; color: #1e293b; margin: 20px; }
        .header { text-align: center; margin-bottom: 20px; border-bottom: 2px solid #1e3a8a; padding-bottom: 12px; }
        .header-table { width: 100%; border: none; margin-bottom: 10px; }
        .header-table td { border: none; vertical-align: middle; }
        .logo-cell { width: 80px; text-align: center; }
        .title-cell { text-align: center; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 9.5pt; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
        th { background-color: #1e3a8a; color: #ffffff; font-weight: 600; text-align: center; }
        .college-title { background-color: #f1f5f9; color: #1e3a8a; font-weight: bold; font-size: 11pt; padding: 8px; border: 1px solid #cbd5e1; margin-top: 24px; margin-bottom: 8px; }
        .subtotal-row { background-color: #f8fafc; font-weight: bold; }
        .summary-card { background-color: #f8fafc; border: 1.5px solid #94a3b8; padding: 14px; margin-top: 20px; margin-bottom: 30px; }
        .summary-table { width: 100%; border-collapse: collapse; margin-bottom: 0; }
        .summary-table td { border: 1px solid #cbd5e1; padding: 8px 10px; vertical-align: middle; }
        .signature-table { width: 100%; border: none; margin-top: 40px; }
        .signature-table td { border: none; padding: 20px 0; text-align: center; font-weight: bold; color: #334155; }
      </style>
    </head>
    <body>
      <div class="header">
        <table class="header-table">
          <tr>
            <td class="logo-cell">
              ${cachedCollegeLogoBase64 ? `<img src="${cachedCollegeLogoBase64}" width="64" height="64" style="border-radius: 50%; object-fit: cover;" />` : ''}
            </td>
            <td class="title-cell">
              <h1 style="font-size: 16pt; color: #1e3a8a; margin: 0; text-transform: uppercase; font-weight: bold;">JAYA SAKTHI CENTRAL VALUATION</h1>
              <p style="font-size: 9.5pt; color: #b45309; font-weight: bold; margin: 3px 0; text-transform: uppercase;">
                Jaya Educational Trust • NAAC "A" Grade Accredited Institution • Approved by AICTE, Affiliated to Anna University
              </p>
              <h2 style="font-size: 12pt; color: #334155; margin: 4px 0;">${escapeHtml(dayData.examTitle)}</h2>
              <p style="font-size: 9.5pt; color: #64748b; margin: 2px 0;"><strong>Date of Valuation:</strong> ${escapeHtml(dayData.dateFormatted)}</p>
            </td>
            <td class="logo-cell">
              ${cachedNaacLogoBase64 ? `<img src="${cachedNaacLogoBase64}" width="64" height="64" style="border-radius: 50%; object-fit: cover;" />` : ''}
            </td>
          </tr>
        </table>
      </div>

      <h3 style="color: #334155; margin-bottom: 6px;">1. Daily Central Valuation Examiners Attendance Count</h3>
      <table>
        <thead>
          <tr>
            <th>College</th>
            <th>Total Assigned</th>
            <th>Present</th>
            <th>Absent</th>
            <th>Remarks</th>
          </tr>
        </thead>
        <tbody>
  `;

  dayData.attendance.forEach((att) => {
    htmlContent += `
      <tr>
        <td><strong>${escapeHtml(att.collegeCode)}</strong></td>
        <td style="text-align: center;">${escapeHtml(att.totalAssigned)}</td>
        <td style="text-align: center;">${escapeHtml(att.present)}</td>
        <td style="text-align: center;">${escapeHtml(att.absent)}</td>
        <td>${escapeHtml(att.remarks || (att.absent === 0 ? 'Full Present' : `${att.absent} Absent`))}</td>
      </tr>
    `;
  });

  htmlContent += `
      <tr class="subtotal-row">
        <td>TOTAL</td>
        <td style="text-align: center;">${summary.examinersTotal}</td>
        <td style="text-align: center;">${summary.examinersPresent}</td>
        <td style="text-align: center;">${summary.examinersAbsent}</td>
        <td>${escapeHtml(dayData.academicNote)}</td>
      </tr>
    </tbody>
  </table>

  <h3 style="color: #334155; margin-top: 20px; margin-bottom: 6px;">2. College-Wise &amp; Faculty Subject Valuation Details</h3>
  `;

  COLLEGES.forEach((college) => {
    const collegeRecords = dayData.records.filter((r) => r.collegeCode === college.code);
    const subtotal = calculateCollegeSubtotal(dayData.records, college.code);

    htmlContent += `
      <div class="college-title">COLLEGE: ${escapeHtml(college.fullName.toUpperCase())} (${escapeHtml(college.code)})</div>
      <table>
        <thead>
          <tr>
            <th style="width: 5%;">S.No</th>
            <th style="width: 8%;">Dept</th>
            <th style="width: 18%;">Faculty Name</th>
            <th style="width: 14%;">Subject Code</th>
            <th style="width: 21%;">Subject Name</th>
            <th style="width: 9%;">Paper Issued</th>
            <th style="width: 9%;">Paper Corrected</th>
            <th style="width: 8%;">Time In</th>
            <th style="width: 8%;">Time Out</th>
          </tr>
        </thead>
        <tbody>
    `;

    if (collegeRecords.length === 0 || (collegeRecords.length === 1 && collegeRecords[0].facultyName === 'NIL')) {
      htmlContent += `
        <tr>
          <td style="text-align: center;">1</td>
          <td style="text-align: center;">ALL</td>
          <td>NIL</td>
          <td>-</td>
          <td>-</td>
          <td style="text-align: center;">0</td>
          <td style="text-align: center;">0</td>
          <td style="text-align: center;">-</td>
          <td style="text-align: center;">-</td>
        </tr>
      `;
    } else {
      collegeRecords.forEach((r, idx) => {
        htmlContent += `
          <tr>
            <td style="text-align: center;">${idx + 1}</td>
            <td style="text-align: center;"><strong>${escapeHtml(r.dept)}</strong></td>
            <td>${escapeHtml(r.facultyName)}</td>
            <td><code>${escapeHtml(formatSubjectCodesOnly(r.subjectCodes))}</code></td>
            <td>${escapeHtml(formatSubjectNamesOnly(r.subjectCodes))}</td>
            <td style="text-align: center;">${escapeHtml(r.paperIssued)}</td>
            <td style="text-align: center;"><strong>${escapeHtml(r.paperCorrected)}</strong></td>
            <td style="text-align: center;">${escapeHtml(r.timeIn || '-')}</td>
            <td style="text-align: center;">${escapeHtml(r.timeOut || '-')}</td>
          </tr>
        `;
      });
    }

    htmlContent += `
        <tr class="subtotal-row">
          <td colspan="5" style="text-align: right;"><strong>COLLEGE TOTAL:</strong></td>
          <td style="text-align: center;"><strong>${subtotal.totalIssued}</strong></td>
          <td style="text-align: center;"><strong>${subtotal.totalCorrected}</strong></td>
          <td colspan="2" style="text-align: center;"><strong>${subtotal.completionRate}% Completed</strong></td>
        </tr>
      </tbody>
    </table>
    `;
  });

  htmlContent += `
    <div class="summary-card">
      <h3 style="margin-top: 0; margin-bottom: 10px; color: #1e3a8a; text-align: center;">3. Overall Valuation Summary</h3>
      <table class="summary-table">
        <thead>
          <tr>
            <th style="background-color: #1e3a8a; color: #ffffff; text-align: center; width: 55%;">CUMULATIVE VALUATION SUMMARY</th>
            <th style="background-color: #1e3a8a; color: #ffffff; text-align: center; width: 45%;">TOTAL COUNT</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="text-align: center; background-color: #f8fafc;">
              <strong>TOTAL PAPERS CORRECTED TODAY (${escapeHtml(dayData.dateFormatted)}):</strong>
            </td>
            <td style="text-align: center; background-color: #f8fafc;">
              <strong style="color: #78350f;">${summary.totalCorrectedToday} / ${summary.totalIssuedToday}</strong> (${summary.completionPercentage}% Completed)
            </td>
          </tr>
          <tr>
            <td style="text-align: center; background-color: #f8fafc;">
              <strong>PREVIOUS CUMULATIVE TILL DATE:</strong>
            </td>
            <td style="text-align: center; background-color: #f8fafc;">
              <strong style="color: #78350f;">${summary.previousCumulative} scripts</strong>
            </td>
          </tr>
          <tr>
            <td style="text-align: center; background-color: #eff6ff; color: #1e3a8a;">
              <strong>GRAND TOTAL CUMULATIVE PAPERS VALUED:</strong>
            </td>
            <td style="text-align: center; background-color: #eff6ff; color: #1e3a8a;">
              <strong>${summary.totalCumulative} scripts</strong>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <table class="signature-table">
      <tr>
        <td style="width: 50%;">
          ________________________________________<br/>
          <strong>${escapeHtml(dayData.campOfficer || 'CAMP OFFICER CENTRAL VALUATION')}</strong><br/>
          Jaya Group Central Valuation Camp
        </td>
        <td style="width: 50%;">
          ________________________________________<br/>
          <strong>${escapeHtml(dayData.director || 'DIRECTOR (ACAD)')}</strong><br/>
          Jaya Group of Engineering Colleges
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;

  const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const downloadLink = document.createElement('a');
  downloadLink.href = url;
  downloadLink.download = `Central_Valuation_${dayData.dateFormatted}.doc`;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);
  URL.revokeObjectURL(url);
}
