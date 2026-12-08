import React, { useEffect, useState } from "react";
import "./table.css";

type CellValue = string | number | null;
type Row = { id: string; [key: string]: CellValue };
type Column = { key: string; label: string; editable?: boolean };

type EditableTableProps = {
  columns: Column[];
  rows: Row[];
  density?: "normal" | "compact";
  editable?: boolean;
  pageSize?: number;
  initialSort?: string;
  onRowsChange?: (rows: Row[]) => void;
};

export function EditableTable({
  columns, rows, density = "normal", editable = false, pageSize = 10, initialSort = "", onRowsChange
}: EditableTableProps) {
  const [records, setRecords] = useState(rows);
  const [sort, setSort] = useState({ column: initialSort, descending: false });
  const [page, setPage] = useState(0);
  const [edit, setEdit] = useState<{ id: string; column: string; value: string }>();

  useEffect(() => {
    setRecords(rows);
    setEdit(undefined);
  }, [rows]);
  useEffect(() => {
    if (!editable) setEdit(undefined);
  }, [editable]);

  const step = Math.max(1, Math.floor(pageSize) || 1);
  const pageCount = Math.max(1, Math.ceil(records.length / step));
  const activePage = Math.min(page, pageCount - 1);
  const ordered = [...records];
  if (columns.some(column => column.key === sort.column)) {
    ordered.sort((a, b) => {
      const first = a[sort.column];
      const second = b[sort.column];
      const order = typeof first === "number" && typeof second === "number"
        ? first - second
        : String(first ?? "").localeCompare(String(second ?? ""), undefined, { numeric: true });
      return sort.descending ? -order : order;
    });
  }

  function chooseSort(column: string) {
    setSort({ column, descending: sort.column === column && !sort.descending });
    setPage(0);
    setEdit(undefined);
  }

  function saveEdit(row: Row, column: Column) {
    if (!edit) return;
    const value = typeof row[column.key] === "number" ? Number(edit.value) : edit.value;
    if (typeof value === "number" && (!edit.value.trim() || !Number.isFinite(value))) return;
    const next = records.map(record => record.id === row.id ? { ...record, [column.key]: value } : record);
    setRecords(next);
    onRowsChange?.(next);
    setEdit(undefined);
  }

  return <section className="library-data-table" data-density={density}>
    <div className="library-data-table-scroll">
      <table aria-label="项目数据">
        <thead><tr>{columns.map(column => (
          <th key={column.key} scope="col" aria-sort={sort.column === column.key ? (sort.descending ? "descending" : "ascending") : undefined}>
            <button type="button" onClick={() => chooseSort(column.key)}>
              {column.label} {sort.column === column.key && <span aria-hidden="true">{sort.descending ? "\u2193" : "\u2191"}</span>}
            </button>
          </th>
        ))}</tr></thead>
        <tbody>
          {ordered.slice(activePage * step, (activePage + 1) * step).map(row => <tr key={row.id}>{columns.map(column => {
            const value = String(row[column.key] ?? "");
            const canEdit = editable && column.editable && column.key !== "id";
            return <td key={column.key}>
              {canEdit && edit?.id === row.id && edit.column === column.key
                ? <form onSubmit={event => { event.preventDefault(); saveEdit(row, column); }}>
                    <input aria-label={column.label} type={typeof row[column.key] === "number" ? "number" : "text"} step="any"
                      autoFocus value={edit.value} onChange={event => setEdit({ ...edit, value: event.target.value })}
                      onKeyDown={event => { if (event.key === "Escape") setEdit(undefined); }} />
                    <button type="submit" aria-label="保存单元格">保存</button>
                    <button type="button" aria-label="取消编辑" onClick={() => setEdit(undefined)}>取消</button>
                  </form>
                : canEdit
                  ? <button className="library-data-table-cell" type="button" aria-label={"编辑 " + column.label + " " + value}
                      onClick={() => setEdit({ id: row.id, column: column.key, value })}>{value || "-"}</button>
                  : value}
            </td>;
          })}</tr>)}
          {!records.length && <tr><td colSpan={Math.max(1, columns.length)} className="library-data-table-empty">暂无数据</td></tr>}
        </tbody>
      </table>
    </div>
    <footer>
      <span>{records.length} 条记录</span>
      <div>
        <button type="button" disabled={activePage === 0} onClick={() => { setEdit(undefined); setPage(activePage - 1); }}>上一页</button>
        <span aria-live="polite">{activePage + 1} / {pageCount}</span>
        <button type="button" disabled={activePage >= pageCount - 1} onClick={() => { setEdit(undefined); setPage(activePage + 1); }}>下一页</button>
      </div>
    </footer>
  </section>;
}
