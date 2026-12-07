import { PortableText } from "next-sanity";
import type {
  PortableTextBlock,
  PortableTextReactComponents,
} from "next-sanity";
import type { JSX } from "react";

interface TableCellValue {
  _key: string;
  value?: PortableTextBlock[] | null;
}

export interface TableRowValue {
  _key: string;
  cells?: TableCellValue[] | null;
}

export interface TableBlockValue {
  headerRows?: number | null;
  rows?: TableRowValue[] | null;
}

function TableCell({
  cell,
  isHeader,
  cellComponents,
}: Readonly<{
  cell: TableCellValue;
  isHeader: boolean;
  cellComponents: Partial<PortableTextReactComponents>;
}>) {
  const CellTag = isHeader ? "th" : "td";

  return (
    <CellTag
      className="border border-border px-3 py-2 text-left align-top"
      scope={isHeader ? "col" : undefined}
    >
      {Array.isArray(cell.value) ? (
        <PortableText components={cellComponents} value={cell.value} />
      ) : null}
    </CellTag>
  );
}

function TableRow({
  row,
  isHeader,
  cellComponents,
}: Readonly<{
  row: TableRowValue;
  isHeader: boolean;
  cellComponents: Partial<PortableTextReactComponents>;
}>) {
  return (
    <tr>
      {(row.cells ?? []).map((cell) => (
        <TableCell
          cell={cell}
          cellComponents={cellComponents}
          isHeader={isHeader}
          key={cell._key}
        />
      ))}
    </tr>
  );
}

export function TableBlock({
  headerRows,
  rows,
  cellComponents,
}: Readonly<
  TableBlockValue & {
    cellComponents: Partial<PortableTextReactComponents>;
  }
>): JSX.Element | null {
  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }

  const headerRowCount = Math.max(0, headerRows ?? 0);
  const headRows = rows.slice(0, headerRowCount);
  const bodyRows = rows.slice(headerRowCount);

  return (
    <div className="not-prose my-6 overflow-x-auto">
      {/* Cells inherit `wrap-anywhere` from the rich-text root. Reset it here
          so a wide table scrolls instead of splitting words. */}
      <table className="w-full border-collapse text-sm wrap-normal">
        {headRows.length > 0 ? (
          <thead>
            {headRows.map((row) => (
              <TableRow
                cellComponents={cellComponents}
                isHeader
                row={row}
                key={row._key}
              />
            ))}
          </thead>
        ) : null}
        <tbody>
          {bodyRows.map((row) => (
            <TableRow
              cellComponents={cellComponents}
              isHeader={false}
              row={row}
              key={row._key}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
