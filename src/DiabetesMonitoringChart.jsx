import React, { useState, useEffect, useRef } from 'react';
import html2pdf from 'html2pdf.js';
import { jsPDF } from 'jspdf';
import './DiabetesMonitoringChart.css';

const ROWS_PER_PAGE = 31;
const PDF_SHEET_WIDTH = 756;
const PDF_SHEET_HEIGHT = 1084;
const MAX_NOTE_WORDS = 10;
const CLINIC = {
  name: 'Apex Diabetes - Thyroid and Hormone Clinic',
  phone: '95866 05660',
};

function blankRow() {
  return {
    date: '',
    fastMorn: '',
    after2Morn: '',
    beforeAft: '',
    after2Aft: '',
    beforeEve: '',
    after2Eve: '',
    mid3am: '',
    insMornBefore: '',
    insMornAfter: '',
    insAftBefore: '',
    insAftAfter: '',
    insEveBefore: '',
    insEveAfter: '',
    notes: '',
  };
}

function blankPage() {
  return {
    patient: '',
    month: '',
    rows: Array.from({ length: ROWS_PER_PAGE }, () => blankRow()),
  };
}

function newPageId() {
  return `p_${Date.now()}`;
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function isOldDayFormat(value) {
  return /^\d+\s*-?\s*$/.test(String(value || '').trim());
}

function toIsoDate(value) {
  if (!value || isOldDayFormat(value)) return '';
  const v = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const ddMmYyyy = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (ddMmYyyy) {
    const [, day, month, year] = ddMmYyyy;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  const ddMm = v.match(/^(\d{1,2})\/(\d{1,2})$/);
  if (ddMm) {
    const [, day, month] = ddMm;
    const year = new Date().getFullYear();
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  return '';
}

function displayDdMmYyyy(value) {
  const iso = toIsoDate(value);
  if (!iso) return '';
  const [year, month, day] = iso.split('-');
  return `${day}/${month}/${year}`;
}

function limitWords(text, max = MAX_NOTE_WORDS) {
  const parts = text.split(/(\s+)/);
  let words = 0;
  let result = '';

  for (const part of parts) {
    if (/^\s+$/.test(part)) {
      if (words > 0 && words < max) result += part;
      continue;
    }
    if (words >= max) break;
    result += part;
    words += 1;
  }

  return result;
}

// function countWords(text) {
//   return text.trim().split(/\s+/).filter(Boolean).length;
// }

function normalizePage(page) {
  if (!page || !Array.isArray(page.rows)) return blankPage();
  const rows = page.rows.slice(0, ROWS_PER_PAGE).map((row) => ({
    ...row,
    date: toIsoDate(row.date),
    notes: limitWords(row.notes || ''),
  }));
  while (rows.length < ROWS_PER_PAGE) {
    rows.push(blankRow());
  }
  return { patient: page.patient || '', month: page.month || '', rows };
}

function DateCell({ value, onChange }) {
  const iso = toIsoDate(value);
  const display = displayDdMmYyyy(value);

  return (
    <td className="date-cell">
      <div className="date-picker-wrap screen-only">
        <span className={`date-display${display ? '' : ' date-display-empty'}`}>
          {display || 'dd/mm/yyyy'}
        </span>
        <input
          type="date"
          className="date-native"
          value={iso}
          onChange={(e) => onChange(e.target.value)}
          aria-label="Select date"
        />
      </div>
      <span className="print-only">{display}</span>
    </td>
  );
}

function Cell({ value, onChange, shaded, notes }) {
  if (notes) {
    // const wordCount = countWords(value);
    return (
      <td className="notes-cell">
        <textarea
          className="notes-input screen-only"
          rows={1}
          value={value}
          // placeholder={`Max ${MAX_NOTE_WORDS} words`}
          onChange={(e) => onChange(limitWords(e.target.value))}
        />
        <span className="print-only notes-print">{value}</span>
      </td>
    );
  }

  return (
    <td className={shaded ? 'shaded' : ''}>
      <input
        type="text"
        className="screen-only"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="print-only">{value}</span>
    </td>
  );
}

function ChartTable({ rows, onRowChange }) {
  return (
    <table className="chart-table">
      <colgroup>
        <col className="col-date" />
        <col span={6} className="col-num" />
        <col className="col-num" />
        <col span={6} className="col-num" />
        <col className="col-notes" />
      </colgroup>
      <thead>
        <tr>
          <th rowSpan={3}>તારીખ</th>
          <th colSpan={2}>સવારે</th>
          <th colSpan={2}>બપોરે</th>
          <th colSpan={2}>સાંજે</th>
          <th rowSpan={3}>મધ<br />રાત્રિનું<br />3 Am</th>
          <th colSpan={6}>ઇન્સ્યુલિન</th>
          <th rowSpan={3}>નોંધ</th>
        </tr>
        <tr>
          <th colSpan={2}>(નાસ્તો)</th>
          <th colSpan={2}>(જમીને)</th>
          <th colSpan={2}>(જમીને)</th>
          <th colSpan={2}>સવારે (નાસ્તો)</th>
          <th colSpan={2}>બપોરે (જમીને)</th>
          <th colSpan={2}>સાંજે (જમીને)</th>
        </tr>
        <tr>
          <th>ભૂખ્યા<br />પેટે</th>
          <th className="shaded">(2)<br />કલાકે</th>
          <th>પહેલા</th>
          <th className="shaded">(2)<br />કલાકે</th>
          <th>પહેલા</th>
          <th className="shaded">(2)<br />કલાકે</th>
          <th>પહેલા</th>
          <th className="shaded">પછી</th>
          <th>પહેલા</th>
          <th className="shaded">પછી</th>
          <th>પહેલા</th>
          <th className="shaded">પછી</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            <DateCell value={row.date} onChange={(v) => onRowChange(i, 'date', v)} />
            <Cell value={row.fastMorn} onChange={(v) => onRowChange(i, 'fastMorn', v)} />
            <Cell value={row.after2Morn} onChange={(v) => onRowChange(i, 'after2Morn', v)} shaded />
            <Cell value={row.beforeAft} onChange={(v) => onRowChange(i, 'beforeAft', v)} />
            <Cell value={row.after2Aft} onChange={(v) => onRowChange(i, 'after2Aft', v)} shaded />
            <Cell value={row.beforeEve} onChange={(v) => onRowChange(i, 'beforeEve', v)} />
            <Cell value={row.after2Eve} onChange={(v) => onRowChange(i, 'after2Eve', v)} shaded />
            <Cell value={row.mid3am} onChange={(v) => onRowChange(i, 'mid3am', v)} />
            <Cell value={row.insMornBefore} onChange={(v) => onRowChange(i, 'insMornBefore', v)} />
            <Cell value={row.insMornAfter} onChange={(v) => onRowChange(i, 'insMornAfter', v)} shaded />
            <Cell value={row.insAftBefore} onChange={(v) => onRowChange(i, 'insAftBefore', v)} />
            <Cell value={row.insAftAfter} onChange={(v) => onRowChange(i, 'insAftAfter', v)} shaded />
            <Cell value={row.insEveBefore} onChange={(v) => onRowChange(i, 'insEveBefore', v)} />
            <Cell value={row.insEveAfter} onChange={(v) => onRowChange(i, 'insEveAfter', v)} shaded />
            <Cell value={row.notes} onChange={(v) => onRowChange(i, 'notes', v)} notes />
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function DiabetesMonitoringChart() {
  const [pageIds, setPageIds] = useState([]);
  const [current, setCurrent] = useState(0);
  const [page, setPage] = useState(blankPage());
  const [downloading, setDownloading] = useState(false);
  const saveTimer = useRef(null);
  const chartAppRef = useRef(null);

  useEffect(() => {
    let ids = loadJson('chart-page-ids', []);
    if (ids.length === 0) {
      const id = newPageId();
      ids = [id];
      saveJson('chart-page-ids', ids);
      saveJson(`chart-page-${id}`, blankPage());
    }
    setPageIds(ids);
    const data = normalizePage(loadJson(`chart-page-${ids[0]}`, blankPage()));
    setPage(data);
  }, []);

  useEffect(() => {
    if (pageIds.length === 0) return;
    const id = pageIds[current];
    setPage(normalizePage(loadJson(`chart-page-${id}`, blankPage())));
  }, [current, pageIds]);

  const savePage = (id, data) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveJson(`chart-page-${id}`, data), 400);
  };

  const updatePage = (updater) => {
    setPage((prev) => {
      const next = updater(prev);
      if (pageIds[current]) savePage(pageIds[current], next);
      return next;
    });
  };

  const onRowChange = (index, key, value) => {
    updatePage((prev) => {
      const rows = [...prev.rows];
      rows[index] = { ...rows[index], [key]: value };
      return { ...prev, rows };
    });
  };

  const addNewPage = () => {
    const id = newPageId();
    const nextIds = [...pageIds, id];
    setPageIds(nextIds);
    saveJson('chart-page-ids', nextIds);
    saveJson(`chart-page-${id}`, blankPage());
    setCurrent(nextIds.length - 1);
  };

  const deletePage = () => {
    if (pageIds.length <= 1) return;
    // eslint-disable-next-line no-restricted-globals
    if (!confirm('Delete this page? This cannot be undone.')) return;

    const id = pageIds[current];
    const nextIds = pageIds.filter((_, i) => i !== current);
    localStorage.removeItem(`chart-page-${id}`);
    saveJson('chart-page-ids', nextIds);
    setPageIds(nextIds);
    setCurrent(Math.min(current, nextIds.length - 1));
  };

  const downloadPdf = async () => {
    const sheet = chartAppRef.current?.querySelector('.chart-sheet');
    if (!sheet || downloading) return;

    setDownloading(true);
    chartAppRef.current?.classList.add('pdf-export-mode');

    const patient = (page.patient || 'patient').trim().replace(/[^\w\s-]/g, '');
    const month = (page.month || 'chart').trim().replace(/[^\w\s-]/g, '');
    const filename = `diabetes-chart-${patient || 'patient'}-${month || 'chart'}.pdf`;

    try {
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });

      const canvas = await html2pdf()
        .set({
          margin: 0,
          html2canvas: {
            scale: 2,
            backgroundColor: '#ffffff',
            useCORS: true,
            width: PDF_SHEET_WIDTH,
            height: PDF_SHEET_HEIGHT,
            windowWidth: PDF_SHEET_WIDTH,
            scrollX: 0,
            scrollY: 0,
          },
        })
        .from(sheet)
        .toCanvas()
        .get('canvas');

      const imgData = canvas.toDataURL('image/jpeg', 0.98);
      const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 5;
      const contentWidth = pageWidth - margin * 2;
      const contentHeight = pageHeight - margin * 2;

      pdf.addImage(imgData, 'JPEG', margin, margin, contentWidth, contentHeight);
      pdf.save(filename);
    } finally {
      chartAppRef.current?.classList.remove('pdf-export-mode');
      setDownloading(false);
    }
  };

  return (
    <div className="chart-app" ref={chartAppRef}>
      <div className="chart-toolbar no-print">
        <button type="button" onClick={() => setCurrent((c) => Math.max(0, c - 1))} disabled={current === 0}>
          ◀
        </button>
        <span className="page-info">
          Page {current + 1} / {pageIds.length || 1}
        </span>
        <button
          type="button"
          onClick={() => setCurrent((c) => Math.min(pageIds.length - 1, c + 1))}
          disabled={current >= pageIds.length - 1}
        >
          ▶
        </button>
        <button type="button" onClick={addNewPage}>
          + New Page
        </button>
        <button
          type="button"
          className="danger"
          onClick={deletePage}
          disabled={pageIds.length <= 1}
        >
          Delete Page
        </button>
        <button type="button" className="primary" onClick={downloadPdf} disabled={downloading}>
          {downloading ? 'Downloading…' : 'Download Page'}
        </button>
      </div>

      <div className="chart-sheet">
        <div className="chart-header">
          <h1>{CLINIC.name}</h1>
          <div className="phone">Mo. {CLINIC.phone}</div>
        </div>

        <div className="chart-title">Diabetes Monitoring Chart (ડાયાબીતીસ ચાર્ટ)</div>

        <div className="chart-meta">
          <label>
            Patient name:
            <input
              className="screen-only"
              value={page.patient}
              onChange={(e) => updatePage((p) => ({ ...p, patient: e.target.value }))}
            />
            <span className="print-only meta-print">{page.patient}</span>
          </label>
          <label>
            Month:
            <input
              className="screen-only"
              value={page.month}
              onChange={(e) => updatePage((p) => ({ ...p, month: e.target.value }))}
            // placeholder="e.g. July 2026"
            />
            <span className="print-only meta-print">{page.month}</span>
          </label>
        </div>

        <div className="table-wrap">
          <ChartTable rows={page.rows} onRowChange={onRowChange} />
        </div>
      </div>
    </div>
  );
}
