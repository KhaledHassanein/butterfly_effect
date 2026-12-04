/**
 * DataTable: a real HTML table with a sticky header and optional row selection.
 * Why: native table semantics give screen readers row and column context. When rows are
 * selectable they use a roving tab stop (one Tab press enters the rows; Up/Down, Home and End
 * move; Enter or Space selects), so a long table is not a long run of tab stops. Cells show
 * whatever `render` returns; the table itself never calculates.
 */
import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cx } from './cx.ts'

export interface DataTableColumn<T> {
  key: string
  header: string
  align?: 'start' | 'end'
  render: (row: T) => ReactNode
}

export interface DataTableProps<T> {
  caption: string
  columns: readonly DataTableColumn<T>[]
  rows: readonly T[]
  rowKey: (row: T) => string
  onRowSelect?: (row: T) => void
  selectedKey?: string
  emptyText: string
}

/**
 * Render the table.
 * @param props caption (the accessible name), columns, rows, key function, optional selection
 *   handler and selected key, and the text for the empty state
 * @returns the scrollable table
 */
export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  onRowSelect,
  selectedKey,
  emptyText,
}: DataTableProps<T>) {
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([])
  const selectable = Boolean(onRowSelect)
  const selectedIndex = rows.findIndex((row) => rowKey(row) === selectedKey)
  const tabStopIndex = selectedIndex >= 0 ? selectedIndex : 0

  const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>, index: number, row: T) => {
    const last = rows.length - 1
    const targets: Record<string, number> = {
      ArrowDown: Math.min(index + 1, last),
      ArrowUp: Math.max(index - 1, 0),
      Home: 0,
      End: last,
    }
    if (event.key in targets) {
      event.preventDefault()
      rowRefs.current[targets[event.key] ?? index]?.focus()
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onRowSelect?.(row)
    }
  }

  return (
    <div className="be-table-wrap">
      <table className="be-table">
        <caption className="be-table__caption">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cx('be-table__th', column.align === 'end' && 'be-table__th--end')}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td className="be-table__empty" colSpan={columns.length}>
                {emptyText}
              </td>
            </tr>
          )}
          {rows.map((row, index) => {
            const key = rowKey(row)
            const selected = key === selectedKey
            return (
              <tr
                key={key}
                ref={(el) => {
                  rowRefs.current[index] = el
                }}
                className={cx(
                  selectable && 'be-table__row--selectable',
                  selected && 'be-table__row--selected',
                )}
                tabIndex={selectable ? (index === tabStopIndex ? 0 : -1) : undefined}
                aria-current={selected ? 'true' : undefined}
                onClick={selectable ? () => onRowSelect?.(row) : undefined}
                onKeyDown={selectable ? (event) => onKeyDown(event, index, row) : undefined}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cx('be-table__td', column.align === 'end' && 'be-table__td--end')}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
