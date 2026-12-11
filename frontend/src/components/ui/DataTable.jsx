import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import { Button } from './Button';
import { EmptyState, ErrorState, LoadingState } from './States';

export function DataTable({
  columns = [],
  data = [],
  keyField = 'id',
  theme = 'patient',
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No records available',
  emptyDescription = 'Records will populate here once connected to live operational endpoints.',
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search records...',
  filterSlot,
  sortBy,
  sortOrder = 'asc',
  onSortChange,
  page = 1,
  totalPages = 1,
  totalItems,
  onPageChange,
}) {
  const isAdmin = theme === 'admin';

  const renderSortIcon = (colKey) => {
    if (sortBy !== colKey) {
      return <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5" />
    );
  };

  return (
    <div className="space-y-4">
      {(onSearchChange || filterSlot) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {onSearchChange && (
            <div className="relative w-full sm:max-w-xs">
              <Search
                className={`pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
                  isAdmin ? 'text-cmd-muted' : 'text-ink-subtle'
                }`}
              />
              <input
                type="search"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className={`w-full rounded-xl border py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 ${
                  isAdmin
                    ? 'bg-cmd-bg border-cmd-border text-cmd-text placeholder:text-cmd-muted/60 focus:border-cmd-mint focus:ring-cmd-mint/30'
                    : 'bg-white border-sage-border text-ink placeholder:text-ink-subtle focus:border-forest focus:ring-forest/20'
                }`}
              />
            </div>
          )}
          {filterSlot && <div className="flex flex-wrap items-center gap-2">{filterSlot}</div>}
        </div>
      )}

      {loading ? (
        <LoadingState theme={theme} />
      ) : error ? (
        <ErrorState theme={theme} message={error} onRetry={onRetry} />
      ) : data.length === 0 ? (
        <EmptyState
          theme={theme}
          title={emptyTitle}
          description={emptyDescription}
        />
      ) : (
        <div
          className={`overflow-hidden rounded-card border ${
            isAdmin
              ? 'border-cmd-border bg-cmd-panel'
              : 'border-sage-border bg-white shadow-card'
          }`}
        >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-inherit text-left text-sm">
              <thead
                className={
                  isAdmin
                    ? 'bg-cmd-bg/60 text-cmd-muted'
                    : 'bg-cream-soft text-ink-muted'
                }
              >
                <tr>
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      scope="col"
                      className="px-4 py-3 text-xs font-semibold uppercase tracking-wider"
                    >
                      {col.sortable && onSortChange ? (
                        <button
                          type="button"
                          onClick={() => onSortChange(col.key)}
                          className="inline-flex items-center gap-1.5 hover:opacity-80"
                        >
                          {col.label}
                          {renderSortIcon(col.key)}
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody
                className={`divide-y ${
                  isAdmin ? 'divide-cmd-border/70' : 'divide-sage/70'
                }`}
              >
                {data.map((row, idx) => (
                  <tr
                    key={row[keyField] || idx}
                    className={
                      isAdmin
                        ? 'hover:bg-cmd-panelHover/60'
                        : 'hover:bg-cream-soft/70'
                    }
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-3.5 ${
                          isAdmin ? 'text-cmd-text' : 'text-ink'
                        }`}
                      >
                        {col.render ? col.render(row) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {onPageChange && totalPages > 1 && (
            <div
              className={`flex items-center justify-between border-t px-4 py-3 text-xs ${
                isAdmin
                  ? 'border-cmd-border text-cmd-muted'
                  : 'border-sage text-ink-muted'
              }`}
            >
              <span>
                Page {page} of {totalPages}
                {typeof totalItems === 'number' ? ` (${totalItems} total)` : ''}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  theme={theme}
                  disabled={page <= 1}
                  onClick={() => onPageChange(page - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  theme={theme}
                  disabled={page >= totalPages}
                  onClick={() => onPageChange(page + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
