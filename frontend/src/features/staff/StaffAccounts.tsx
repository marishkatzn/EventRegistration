import { useState, type FormEvent } from 'react'
import { Field, Notice } from '../../components/UI'
import { DataTable, TableRow, WorkspaceHeading } from '../../components/WorkspaceUI'
import { useApi } from '../../hooks/useApi'
import { errorMessage, fieldErrors, write } from '../../services/api'

export type StaffAccount = { id: string; username: string; name: string; role: 'ORGANIZER' | 'DOOR_STAFF'; active: boolean }
const roleLabels = { ORGANIZER: 'Organizer', DOOR_STAFF: 'Door Staff' }
const columns = ['Display name', 'Username', 'Role', 'Status', 'Actions'] as const

export function StaffAccounts() {
  const [editing, setEditing] = useState<StaffAccount | 'new'>()
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [fields, setFields] = useState<Record<string, string>>({})
  const accounts = useApi<StaffAccount[]>('/staff/accounts', revision)
  const account = editing === 'new' ? undefined : editing

  function edit(next: StaffAccount | 'new' | undefined) {
    setEditing(next); setError(''); setNotice(''); setFields({})
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password'))
    const role = form.get('role')
    const active = form.get('active') === 'on'
    if (account && (account.active !== active || account.role !== role || password)
      && !window.confirm('Save these access changes? The staff member will need to sign in again.')) return
    setBusy(true); setError(''); setFields({})
    try {
      await write(account ? 'put' : 'post', '/staff/accounts' + (account ? '/' + account.id : ''),
        { username: account ? undefined : form.get('username'), name: form.get('name'), password, role,
          active: account ? active : undefined })
      setEditing(undefined); setNotice('Staff account saved'); setRevision(value => value + 1)
    } catch (failure) { setError(errorMessage(failure)); setFields(fieldErrors(failure)) }
    finally { setBusy(false) }
  }

  return <>
    <WorkspaceHeading title="Staff accounts" description="Control who can access event operations.">
      {!editing && <button onClick={() => edit('new')}>Add staff</button>}
    </WorkspaceHeading>
    {notice && <Notice tone="success">{notice}</Notice>}
    {(error || accounts.error) && <Notice tone="error">{error || accounts.error}</Notice>}
    {!accounts.data ? (!accounts.error && <Notice>Loading staff accounts…</Notice>) : !accounts.data.length ? <Notice>No staff accounts.</Notice> :
      <DataTable label="Staff accounts" columns={columns}>
        {accounts.data.map(row => <TableRow key={row.id} columns={columns} cells={[
          <div className="account-name"><span className="workspace-avatar" aria-hidden="true">
            {row.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}
          </span><strong>{row.name}</strong></div>,
          row.username, roleLabels[row.role],
          <span className={'pill ' + (row.active ? 'open' : 'cancelled')}>{row.active ? 'Active' : 'Inactive'}</span>,
          <button className="secondary" disabled={busy} onClick={() => edit(row)}>Edit account</button>,
        ]} />)}
      </DataTable>}
    {editing && <section className="card workspace-section" key={account?.id ?? 'new'}>
      <h2>{account ? 'Edit ' + account.name : 'Add staff account'}</h2>
      <form className="workspace-form" onSubmit={save}>
        {!account && <Field id="staff-username" name="username" label="Username" required minLength={3}
          maxLength={40} pattern="[a-zA-Z0-9._-]+" error={fields.username} />}
        <Field id="staff-name" name="name" label="Full name" required maxLength={120}
          defaultValue={account?.name} error={fields.name} />
        <Field id="staff-password" name="password" label={account ? 'New password (optional)' : 'Password'}
          type="password" autoComplete="new-password" required={!account} minLength={12} maxLength={72} error={fields.password} />
        <div className="field"><label htmlFor="staff-role">Role</label>
          <select id="staff-role" name="role" defaultValue={account?.role ?? 'DOOR_STAFF'}>
            {Object.entries(roleLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
          </select></div>
        {account && <label className="actions"><input className="staff-active-input" type="checkbox" name="active"
          defaultChecked={account.active} /> Active account</label>}
        <div className="actions form-wide"><button disabled={busy}>{account ? 'Save account' : 'Create account'}</button>
          <button type="button" className="secondary" disabled={busy} onClick={() => edit(undefined)}>Cancel</button></div>
      </form>
    </section>}
  </>
}
