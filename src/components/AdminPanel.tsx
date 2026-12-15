/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { COLLEGES } from '../data/initialData';
import { CatalogState, UserProfile } from '../types/valuation';
import { addDepartment, addStaff, addSubject, bulkImportCatalog, deleteCatalogItem } from '../services/api';
import {
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';

interface AdminPanelProps {
  currentUser: UserProfile;
  catalog: CatalogState;
  onCatalogChange: (updated: CatalogState) => void;
  onClose: () => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  catalog,
  onCatalogChange,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'subjects' | 'staff' | 'departments'>('subjects');

  // Filters
  const [filterCollege, setFilterCollege] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Mode: Single vs Bulk
  const [entryMode, setEntryMode] = useState<'single' | 'bulk'>('single');

  // Target selectors
  const [singleCollege, setSingleCollege] = useState('JEC');
  const [singleDept, setSingleDept] = useState('CSE');

  // Forms
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');

  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffDesignation, setStaffDesignation] = useState('Assistant Professor');

  const [deptCode, setDeptCode] = useState('');
  const [deptName, setDeptName] = useState('');

  // Bulk Paste
  const [bulkText, setBulkText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const availableDepts = catalog.departments
    .filter((d) => singleCollege === 'ALL' || d.collegeCode === singleCollege)
    .map((d) => d.code);

  useEffect(() => {
    if (availableDepts.length > 0 && !availableDepts.includes(singleDept)) {
      setSingleDept(availableDepts[0]);
    } else if (availableDepts.length === 0 && singleDept !== 'GENERAL') {
      setSingleDept('GENERAL');
    }
  }, [singleCollege, catalog.departments]);

  const showNotification = (msg: string) => {
    setSuccessNotice(msg);
    setTimeout(() => setSuccessNotice(null), 3000);
  };

  // 1. Submit Single Subject
  const handleAddSingleSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectCode.trim()) return;

    setIsSubmitting(true);
    const added = await addSubject({
      code: subjectCode.trim().toUpperCase(),
      name: subjectName.trim() || subjectCode.trim().toUpperCase(),
      dept: singleDept.toUpperCase(),
      collegeCode: singleCollege,
    });

    if (added) {
      onCatalogChange({
        ...catalog,
        subjects: [...catalog.subjects, added],
      });
      setSubjectCode('');
      setSubjectName('');
      showNotification(`Added ${added.code}`);
    }
    setIsSubmitting(false);
  };

  // 2. Submit Single Staff
  const handleAddSingleStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim()) return;

    setIsSubmitting(true);
    const added = await addStaff({
      name: staffName.trim(),
      dept: singleDept.toUpperCase(),
      collegeCode: singleCollege,
      email: staffEmail.trim() || undefined,
      designation: staffDesignation.trim(),
    });

    if (added) {
      onCatalogChange({
        ...catalog,
        staff: [...catalog.staff, added],
      });
      setStaffName('');
      setStaffEmail('');
      showNotification(`Added ${added.name}`);
    }
    setIsSubmitting(false);
  };

  // 3. Submit Single Department
  const handleAddSingleDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptCode.trim()) return;

    setIsSubmitting(true);
    const added = await addDepartment({
      code: deptCode.trim().toUpperCase(),
      name: deptName.trim() || `${deptCode.trim().toUpperCase()} Department`,
      collegeCode: singleCollege,
    });

    if (added) {
      onCatalogChange({
        ...catalog,
        departments: [...catalog.departments, added],
      });
      setDeptCode('');
      setDeptName('');
      showNotification(`Added ${added.code}`);
    }
    setIsSubmitting(false);
  };

  // 4. Handle Bulk Import
  const handleBulkImport = async () => {
    if (!bulkText.trim()) return;
    setIsSubmitting(true);

    const res = await bulkImportCatalog(activeTab, bulkText, singleCollege, singleDept, catalog);
    if (res.success && res.catalog) {
      onCatalogChange(res.catalog);
      if (res.addedCount > 0) {
        setBulkText('');
        showNotification(`Imported ${res.addedCount} item${res.addedCount === 1 ? '' : 's'}`);
      } else {
        showNotification('No new items added (entries were empty or already exist)');
      }
    } else {
      showNotification('Could not import items. Check your formatting and try again.');
    }
    setIsSubmitting(false);
  };

  // 5. Delete Item (inline confirmation — avoids blocked window.confirm in iframes)
  const handleDeleteItem = async (type: 'subjects' | 'staff' | 'departments', id: string) => {
    setConfirmDeleteKey(null);
    await deleteCatalogItem(type, id);
    if (type === 'subjects') {
      onCatalogChange({ ...catalog, subjects: catalog.subjects.filter((s) => s.id !== id) });
    } else if (type === 'staff') {
      onCatalogChange({ ...catalog, staff: catalog.staff.filter((s) => s.id !== id) });
    } else if (type === 'departments') {
      onCatalogChange({ ...catalog, departments: catalog.departments.filter((d) => d.id !== id) });
    }
  };

  // Filtered views
  const filteredSubjects = catalog.subjects.filter((s) => {
    if (filterCollege !== 'ALL' && s.collegeCode !== filterCollege) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return s.code.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.dept.toLowerCase().includes(q);
  });

  const filteredStaff = catalog.staff.filter((s) => {
    if (filterCollege !== 'ALL' && s.collegeCode !== filterCollege) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return s.name.toLowerCase().includes(q) || s.dept.toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q);
  });

  const filteredDepts = catalog.departments.filter((d) => {
    if (filterCollege !== 'ALL' && d.collegeCode !== filterCollege) return false;
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return d.code.toLowerCase().includes(q) || d.name.toLowerCase().includes(q);
  });

  return (
    <div className="bg-white rounded border border-slate-200 overflow-hidden space-y-3">
      {/* Minimal Header */}
      <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between text-xs">
        <span className="font-bold uppercase tracking-wider text-slate-900">
          Master Catalog Admin
        </span>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 text-slate-500 hover:text-slate-900 font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>
      </div>

      {/* Notice */}
      {successNotice && (
        <div className="mx-4 p-2 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded text-xs flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      {/* Tabs and Mode Bar */}
      <div className="px-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => { setActiveTab('subjects'); setConfirmDeleteKey(null); }}
            className={`py-1 px-2.5 text-xs font-semibold rounded transition ${
              activeTab === 'subjects'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Subjects ({catalog.subjects.length})
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('staff'); setConfirmDeleteKey(null); }}
            className={`py-1 px-2.5 text-xs font-semibold rounded transition ${
              activeTab === 'staff'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Staff ({catalog.staff.length})
          </button>

          <button
            type="button"
            onClick={() => { setActiveTab('departments'); setConfirmDeleteKey(null); }}
            className={`py-1 px-2.5 text-xs font-semibold rounded transition ${
              activeTab === 'departments'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Departments ({catalog.departments.length})
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded text-xs">
          <button
            type="button"
            onClick={() => setEntryMode('single')}
            className={`px-2 py-0.5 rounded text-xs font-semibold ${
              entryMode === 'single' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Single
          </button>
          <button
            type="button"
            onClick={() => setEntryMode('bulk')}
            className={`px-2 py-0.5 rounded text-xs font-semibold ${
              entryMode === 'bulk' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'
            }`}
          >
            Bulk Paste
          </button>
        </div>
      </div>

      <div className="px-4 space-y-3">
        {/* Form Container */}
        <div className="bg-slate-50/60 border border-slate-200 rounded p-3 text-xs space-y-2.5">
          {/* Target selectors */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5 font-medium">Campus</label>
              <select
                value={singleCollege}
                onChange={(e) => setSingleCollege(e.target.value)}
                className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
              >
                {COLLEGES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>

            {activeTab !== 'departments' && (
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5 font-medium">Department</label>
                <select
                  value={singleDept}
                  onChange={(e) => setSingleDept(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white uppercase"
                >
                  {availableDepts.length > 0 ? (
                    availableDepts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))
                  ) : (
                    <option value="GENERAL">GENERAL</option>
                  )}
                </select>
              </div>
            )}
          </div>

          {/* Subjects */}
          {activeTab === 'subjects' && (
            <>
              {entryMode === 'single' ? (
                <form onSubmit={handleAddSingleSubject} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Code (e.g. CS3491)"
                      value={subjectCode}
                      onChange={(e) => setSubjectCode(e.target.value.toUpperCase())}
                      className="px-2 py-1 text-xs font-mono border border-slate-300 rounded bg-white uppercase"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Subject Name"
                      value={subjectName}
                      onChange={(e) => setSubjectName(e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Subject</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-1.5">
                  <textarea
                    rows={3}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`Code [Tab] Name [Tab] Dept [Tab] College\nCS3491\tArtificial Intelligence\tCSE\t${singleCollege}`}
                    className="w-full p-2 text-xs font-mono border border-slate-300 rounded bg-white"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBulkText('')}
                      className="px-2.5 py-1 border border-slate-300 rounded text-xs text-slate-600 hover:bg-slate-100"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting || !bulkText.trim()}
                      onClick={handleBulkImport}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-semibold"
                    >
                      Import
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Staff */}
          {activeTab === 'staff' && (
            <>
              {entryMode === 'single' ? (
                <form onSubmit={handleAddSingleStaff} className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Staff Name"
                      value={staffName}
                      onChange={(e) => setStaffName(e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    />
                    <input
                      type="email"
                      placeholder="Email (Optional)"
                      value={staffEmail}
                      onChange={(e) => setStaffEmail(e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    />
                    <input
                      type="text"
                      placeholder="Designation"
                      value={staffDesignation}
                      onChange={(e) => setStaffDesignation(e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Staff</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-1.5">
                  <textarea
                    rows={3}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`Name [Tab] Dept [Tab] College\nDr. Sundaram\tCSE\t${singleCollege}`}
                    className="w-full p-2 text-xs font-mono border border-slate-300 rounded bg-white"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={isSubmitting || !bulkText.trim()}
                      onClick={handleBulkImport}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-semibold"
                    >
                      Import
                    </button>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Departments */}
          {activeTab === 'departments' && (
            <>
              {entryMode === 'single' ? (
                <form onSubmit={handleAddSingleDept} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder="Code (e.g. AIDS)"
                      value={deptCode}
                      onChange={(e) => setDeptCode(e.target.value.toUpperCase())}
                      className="px-2 py-1 text-xs font-bold uppercase border border-slate-300 rounded bg-white"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Department Name"
                      value={deptName}
                      onChange={(e) => setDeptName(e.target.value)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Dept</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-1.5">
                  <textarea
                    rows={3}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder={`Code [Tab] Name [Tab] College\nROBOTICS\tRobotics\t${singleCollege}`}
                    className="w-full p-2 text-xs font-mono border border-slate-300 rounded bg-white"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={isSubmitting || !bulkText.trim()}
                      onClick={handleBulkImport}
                      className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-semibold"
                    >
                      Import
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Filter and Search */}
        <div className="flex items-center justify-between gap-2 pt-1 text-xs">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={`Search ${activeTab}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-7 pr-2.5 py-1 text-xs border border-slate-300 rounded bg-white"
            />
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setFilterCollege('ALL')}
              className={`px-2 py-0.5 text-xs rounded ${
                filterCollege === 'ALL' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              All
            </button>
            {COLLEGES.map((c) => (
              <button
                key={c.code}
                onClick={() => setFilterCollege(c.code)}
                className={`px-2 py-0.5 text-xs rounded ${
                  filterCollege === c.code ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {c.code}
              </button>
            ))}
          </div>
        </div>

        {/* Catalog Table */}
        <div className="border border-slate-200 rounded overflow-hidden max-h-72 overflow-y-auto">
          {activeTab === 'subjects' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 border-b border-slate-100 text-[10px] uppercase font-semibold sticky top-0">
                <tr>
                  <th className="py-1.5 px-3">Code</th>
                  <th className="py-1.5 px-3">Name</th>
                  <th className="py-1.5 px-3">Dept</th>
                  <th className="py-1.5 px-3">Campus</th>
                  <th className="py-1.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubjects.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/50">
                    <td className="py-1.5 px-3 font-mono font-bold text-slate-900">{s.code}</td>
                    <td className="py-1.5 px-3 text-slate-800">{s.name}</td>
                    <td className="py-1.5 px-3 text-slate-600">{s.dept}</td>
                    <td className="py-1.5 px-3 text-slate-600">{s.collegeCode}</td>
                    <td className="py-1.5 px-3 text-center">
                      {confirmDeleteKey === `subjects:${s.id}` ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('subjects', s.id)}
                            className="px-1.5 py-0.5 text-[10px] font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`subjects:${s.id}`)}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Delete subject"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'staff' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 border-b border-slate-100 text-[10px] uppercase font-semibold sticky top-0">
                <tr>
                  <th className="py-1.5 px-3">Name</th>
                  <th className="py-1.5 px-3">Dept</th>
                  <th className="py-1.5 px-3">Campus</th>
                  <th className="py-1.5 px-3">Email</th>
                  <th className="py-1.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStaff.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/50">
                    <td className="py-1.5 px-3 font-medium text-slate-900">{st.name}</td>
                    <td className="py-1.5 px-3 text-slate-600">{st.dept}</td>
                    <td className="py-1.5 px-3 text-slate-600">{st.collegeCode}</td>
                    <td className="py-1.5 px-3 text-slate-400 text-[11px]">{st.email || '—'}</td>
                    <td className="py-1.5 px-3 text-center">
                      {confirmDeleteKey === `staff:${st.id}` ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('staff', st.id)}
                            className="px-1.5 py-0.5 text-[10px] font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`staff:${st.id}`)}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Delete staff member"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'departments' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 border-b border-slate-100 text-[10px] uppercase font-semibold sticky top-0">
                <tr>
                  <th className="py-1.5 px-3">Code</th>
                  <th className="py-1.5 px-3">Name</th>
                  <th className="py-1.5 px-3">Campus</th>
                  <th className="py-1.5 px-3 text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDepts.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/50">
                    <td className="py-1.5 px-3 font-mono font-bold text-slate-900">{d.code}</td>
                    <td className="py-1.5 px-3 text-slate-800">{d.name}</td>
                    <td className="py-1.5 px-3 text-slate-600">{d.collegeCode}</td>
                    <td className="py-1.5 px-3 text-center">
                      {confirmDeleteKey === `departments:${d.id}` ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem('departments', d.id)}
                            className="px-1.5 py-0.5 text-[10px] font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="px-1.5 py-0.5 text-[10px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`departments:${d.id}`)}
                          className="text-slate-400 hover:text-rose-600 p-0.5"
                          title="Delete department"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="px-4 py-2 bg-slate-50 border-t border-slate-100 text-[11px] text-slate-400 flex justify-between">
        <span>{catalog.subjects.length} subjects • {catalog.staff.length} staff • {catalog.departments.length} depts</span>
        <span>Real-time sync</span>
      </div>
    </div>
  );
};
