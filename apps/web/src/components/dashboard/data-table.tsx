'use client';

import { useState } from 'react';
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

export type { ColumnDef } from '@tanstack/react-table';

/**
 * Data table (owner, 2026-12-14: "TanStack Table"): shadcn/ui table look with a search box, sortable columns (click a
 * header) and pages. Sorting and search run in the browser on the rows given.
 */
export function DataTable<T>({
  columns,
  data,
  searchPlaceholder = 'Search…',
  pageSize = 10,
  empty = 'Nothing here yet.',
  toolbar,
  minWidth = 640,
}: {
  columns: ColumnDef<T, unknown>[];
  data: T[];
  searchPlaceholder?: string | null;
  pageSize?: number;
  empty?: React.ReactNode;
  /** Extra controls on the right of the search box (filters, buttons). */
  toolbar?: React.ReactNode;
  minWidth?: number;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [filter, setFilter] = useState('');
  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter: filter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize } },
  });
  const rows = table.getRowModel().rows;
  const total = table.getFilteredRowModel().rows.length;
  const { pageIndex } = table.getState().pagination;
  const from = total ? pageIndex * pageSize + 1 : 0;
  const to = Math.min(total, (pageIndex + 1) * pageSize);

  return (
    <div className="space-y-4">
      {(searchPlaceholder !== null || toolbar) && (
        <div className="flex flex-wrap items-center gap-3">
          {searchPlaceholder !== null && (
            <label className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <span className="sr-only">{searchPlaceholder}</span>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                type="search"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={searchPlaceholder}
                className="pl-10"
              />
            </label>
          )}
          {toolbar && <div className="ml-auto flex flex-wrap items-center gap-2">{toolbar}</div>}
        </div>
      )}

      <div className="overflow-hidden rounded-[12px] ring-1 ring-[#e6eaef]">
        <Table style={{ minWidth }}>
          <TableHeader className="bg-[#f7f9fa]">
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((h) => {
                  const sort = h.column.getIsSorted();
                  const canSort = h.column.getCanSort();
                  return (
                    <TableHead
                      key={h.id}
                      aria-sort={sort === 'asc' ? 'ascending' : sort === 'desc' ? 'descending' : undefined}
                    >
                      {h.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={h.column.getToggleSortingHandler()}
                          className="-mx-1 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-[6px] px-1 uppercase hover:text-ink"
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {sort === 'asc' ? (
                            <ArrowUp className="size-3.5" aria-hidden />
                          ) : sort === 'desc' ? (
                            <ArrowDown className="size-3.5" aria-hidden />
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-50" aria-hidden />
                          )}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((r) => (
                <TableRow key={r.id}>
                  {r.getVisibleCells().map((c) => (
                    <TableCell key={c.id}>{flexRender(c.column.columnDef.cell, c.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="py-10 text-center text-muted">
                  {filter ? 'No rows match your search.' : empty}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {total > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-[14.5px] text-muted">
          <p aria-live="polite">
            {from}–{to} of {total}
          </p>
          <div className="flex gap-2">
            {(
              [
                ['Previous page', ChevronLeft, () => table.previousPage(), !table.getCanPreviousPage()],
                ['Next page', ChevronRight, () => table.nextPage(), !table.getCanNextPage()],
              ] as const
            ).map(([text, Icon, go, off]) => (
              <button
                key={text}
                type="button"
                aria-label={text}
                onClick={go}
                disabled={off}
                className={cn(
                  'grid size-10 cursor-pointer place-items-center rounded-[10px] bg-white text-ink ring-1 ring-[#e1e6eb] hover:bg-[#f6f7f9]',
                  'disabled:cursor-default disabled:opacity-40',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
