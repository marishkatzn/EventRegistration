import type { ReactNode } from 'react'
import type { PublicationStatus } from '../types/models'

export function WorkspaceHeading({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return <div className="workspace-heading">
    <div><h1>{title}</h1><p>{description}</p></div>
    {children}
  </div>
}

export function Metric({ label, value, children }: { label: string; value: ReactNode; children?: ReactNode }) {
  return <div className="card workspace-metric">
    <span>{label}</span><strong>{value}</strong>{children && <small>{children}</small>}
  </div>
}

export function DataTable({ label, columns, children }: { label: string; columns: readonly string[]; children: ReactNode }) {
  return <div className="card workspace-table" role="region" aria-label={label} tabIndex={0}>
    <table role="table" aria-label={label}>
      <thead role="rowgroup"><tr role="row">{columns.map(column => <th role="columnheader" key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody role="rowgroup">{children}</tbody>
    </table>
  </div>
}

export function TableRow({ columns, cells }: { columns: readonly string[]; cells: ReactNode[] }) {
  return <tr role="row">{columns.map((column, index) => <td role="cell" key={column}>
    <span className="mobile-cell-label" aria-hidden="true">{column}</span>
    <div className="cell-value">{cells[index]}</div>
  </td>)}</tr>
}

export const publicationLabels = { DRAFT: 'Draft', PUBLISHED: 'Published', CLOSED: 'Closed' } as const

export function PublicationBadge({ status }: { status: PublicationStatus }) {
  return <span className={'pill publication-' + status.toLowerCase()}>{publicationLabels[status]}</span>
}
