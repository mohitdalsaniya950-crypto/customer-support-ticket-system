import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import api from './api';

const STATUSES = ['Open', 'Assigned', 'In Progress', 'Pending', 'Resolved', 'Closed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
    ticket: <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v3a2.5 2.5 0 0 0 0 5v3a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5v-3a2.5 2.5 0 0 0 0-5z" /><path d="M9 8h6M9 12h6" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.5 9A7 7 0 0 1 18 6l2 2M4 16l2 2a7 7 0 0 0 12.5-3" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>
  };
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name] || paths.grid}</svg>;
}

function Brand({ compact = false }) {
  return <div className={`brand ${compact ? 'brand-compact' : ''}`}>
    <span className="brand-mark" aria-hidden="true"><span /></span>
    {!compact && <span className="brand-name">support<span>desk</span></span>}
  </div>;
}

function Auth({ onLogin, resetMode = false }) {
  const [mode, setMode] = useState(resetMode ? 'reset' : 'login');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async event => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setPending(true);
    try {
      if (mode === 'forgot') {
        const { data } = await api.post('/auth/password-reset/request', { email: form.email });
        setSuccess(data.message);
      } else if (mode === 'reset') {
        const token = new URLSearchParams(window.location.search).get('token');
        const { data } = await api.post('/auth/password-reset/confirm', { token, password: form.password });
        setSuccess(data.message);
        setMode('login');
      } else {
        const { data } = await api.post(`/auth/${mode}`, form);
        localStorage.setItem('token', data.token);
        onLogin(data.user);
      }
    } catch (requestError) {
      setError(requestError.code === 'ECONNABORTED' || requestError.code === 'ETIMEDOUT'
        ? 'The server is taking too long to respond. Please try again shortly.'
        : requestError.response?.data?.message || 'Could not connect to the server. Try again.');
    } finally {
      setPending(false);
    }
  };

  const changeMode = () => {
    setMode(current => current === 'login' ? 'register' : 'login');
    setError('');
    setSuccess('');
  };

  return <main className="auth-page">
    <section className="auth-story" aria-label="About SupportDesk">
      <Brand />
      <div className="story-copy">
        <span className="eyebrow eyebrow-light">CUSTOMER SUPPORT, IN SYNC</span>
        <h1>Good support starts with a clear picture.</h1>
        <p>Bring every request, conversation, and next step into one thoughtful workspace.</p>
      </div>
      <div className="story-visual" aria-hidden="true">
        <div className="visual-orbit orbit-one" />
        <div className="visual-orbit orbit-two" />
        <div className="visual-spark spark-one" />
        <div className="visual-spark spark-two" />
        <div className="visual-ticket">
          <div className="visual-ticket-top"><span className="visual-dot" /><span /><span /></div>
          <div className="visual-ticket-line line-long" />
          <div className="visual-ticket-line line-short" />
          <div className="visual-ticket-bottom"><span>SUPPORT REQUEST</span><i /></div>
        </div>
      </div>
      <p className="story-footer">A calmer workspace for better customer care.</p>
    </section>
    <section className="auth-side">
      <div className="auth-mobile-brand"><Brand /></div>
      <form className="auth-card" onSubmit={submit}>
        <span className="eyebrow">YOUR SUPPORT WORKSPACE</span>
        <h2>{mode === 'login' ? 'Welcome back' : mode === 'register' ? 'Create your account' : mode === 'forgot' ? 'Reset your password' : 'Choose a new password'}</h2>
        <p className="auth-intro">{mode === 'login' ? 'Sign in to pick up where you left off.' : mode === 'register' ? 'Create an account to start tracking your requests.' : mode === 'forgot' ? 'We’ll send reset instructions if an account matches that email.' : 'Your reset link is time-limited and can only be used once.'}</p>
        {mode === 'register' && <label className="field">
          <span>Full name</span>
          <input autoComplete="name" placeholder="Jordan Lee" required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} />
        </label>}
        <label className="field">
          <span>Email address</span>
          <input type="email" autoComplete="email" placeholder="you@company.com" required value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} disabled={mode === 'reset'} />
        </label>
        {mode !== 'forgot' && <label className="field">
          <span>Password</span>
          <input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'login' ? 'Enter your password' : 'At least 8 characters'} minLength="8" required value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} />
        </label>}
        {error && <p className="form-error" role="alert">{error}</p>}
        {success && <p className="notice-success" role="status">{success}</p>}
        <button className="button button-primary auth-submit" type="submit" disabled={pending}>
          {pending ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Reset password'}
          {!pending && <Icon name="arrow" size={17} />}
        </button>
        {mode === 'login' && <button type="button" className="text-button forgot-link" onClick={() => { setMode('forgot'); setSuccess(''); }}>Forgot your password?</button>}
        {mode !== 'reset' && <p className="auth-switch">
          {mode === 'register' ? 'Already have an account?' : 'New to SupportDesk?'}
          <button type="button" className="text-button" onClick={() => {
            if (mode === 'forgot') setMode('login');
            else changeMode();
            setSuccess('');
          }}>{mode === 'register' ? 'Sign in' : mode === 'forgot' ? 'Back to sign in' : 'Create an account'}</button>
        </p>}
      </form>
      <p className="auth-legal">Thoughtful support, from first message to resolution.</p>
    </section>
  </main>;
}

function StatCard({ label, value, note, icon, tone }) {
  return <article className={`stat-card stat-${tone}`}>
    <div className="stat-card-head"><span>{label}</span><span className="stat-icon"><Icon name={icon} size={17} /></span></div>
    <strong>{value}</strong>
    <span className="stat-note">{note}</span>
  </article>;
}

function StatusBadge({ status }) {
  return <span className={`status-badge status-${status.toLowerCase().replaceAll(' ', '-')}`}>{status}</span>;
}

function PriorityBadge({ priority }) {
  return <span className={`priority-badge priority-${priority.toLowerCase()}`}><span />{priority}</span>;
}

function ActivityTimeline({ events = [] }) {
  const describe = event => {
    if (event.action === 'status_changed') return `Status changed to ${event.details?.to || 'updated'}`;
    if (event.action === 'priority_changed') return `Priority changed to ${event.details?.to || 'updated'}`;
    const labels = {
      ticket_created: 'Ticket created',
      ticket_assigned: 'Assignment updated',
      category_changed: 'Category updated',
      comment_added: 'Public reply added',
      internal_note_added: 'Internal note added',
      ticket_reopened: 'Ticket reopened',
      attachment_added: 'Attachment added',
      attachment_removed: 'Attachment removed'
    };
    return labels[event.action] || 'Ticket updated';
  };

  return <section className="activity-panel">
    <div className="conversation-heading"><div><h3>Activity</h3><p>Recent changes and handoffs.</p></div></div>
    {!events.length ? <p className="activity-empty">No activity recorded yet.</p> : <ol className="activity-list">{events.slice(-12).reverse().map(event => <li key={event._id}>
      <span className="activity-dot" />
      <span><strong>{describe(event)}</strong><small>{event.actor?.name || 'SupportDesk'} · {event.createdAt ? new Date(event.createdAt).toLocaleString() : ''}</small></span>
    </li>)}</ol>}
  </section>;
}

function TicketTable({ tickets, onSelect, loading }) {
  if (loading) return <div className="ticket-skeletons" aria-label="Loading tickets">
    {[0, 1, 2].map(item => <div className="ticket-skeleton" key={item}><span /><span /><span /><span /></div>)}
  </div>;
  if (!tickets.length) return <div className="empty-state">
    <span className="empty-icon"><Icon name="ticket" size={22} /></span>
    <h3>No matching tickets</h3>
    <p>Try changing your search or filters to find what you need.</p>
  </div>;

  return <>
    <div className="table-scroll">
      <table className="ticket-table">
        <caption className="sr-only">Support tickets. Select a ticket to view its conversation and details.</caption>
        <thead><tr><th scope="col">Ticket</th><th scope="col">Customer</th><th scope="col">Priority</th><th scope="col">Status</th><th scope="col">Assigned to</th><th scope="col"><span className="sr-only">Details</span></th></tr></thead>
        <tbody>{tickets.map(ticket => <tr key={ticket._id}>
          <td><button className="ticket-title-button" onClick={() => onSelect(ticket)}>{ticket.title}<span>#{ticket.ticketNumber || ticket._id.slice(-6).toUpperCase()}</span></button></td>
          <td><span className="customer-name">{ticket.customer?.name || 'Customer'}</span></td>
          <td><PriorityBadge priority={ticket.priority} /></td>
          <td><StatusBadge status={ticket.status} /></td>
          <td><span className="assignee-cell">{ticket.assignedTo?.name || 'Unassigned'}</span></td>
          <td><button className="row-action" aria-label={`View ${ticket.title}`} onClick={() => onSelect(ticket)}><Icon name="arrow" size={16} /></button></td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="ticket-cards">{tickets.map(ticket => <button className="ticket-mobile-card" key={ticket._id} onClick={() => onSelect(ticket)}>
      <span className="mobile-card-top"><span className="ticket-id">#{ticket.ticketNumber || ticket._id.slice(-6).toUpperCase()}</span><StatusBadge status={ticket.status} /></span>
      <strong>{ticket.title}</strong>
      <span className="mobile-card-bottom"><PriorityBadge priority={ticket.priority} /><span>{ticket.customer?.name || 'Customer'}</span><Icon name="arrow" size={16} /></span>
    </button>)}</div>
  </>;
}

function TicketDialog({ ticket, staff, user, employees, error, onClose, onUpdate, onComment, onAttachment, onReopen, onDownload }) {
  const dialogRef = useRef(null);
  const canReply = user.role === 'customer' || ['admin', 'manager'].includes(user.role) ||
    ticket.assignedTo?._id === user.id;
  const [message, setMessage] = useState('');
  const [commentError, setCommentError] = useState('');
  const [sending, setSending] = useState(false);
  const [internalNote, setInternalNote] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const initialFocus = dialogRef.current?.querySelector('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
    (initialFocus || dialogRef.current)?.focus();
    const handleKeyDown = event => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
        if (!focusable?.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialogRef.current)) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, []);

  const submitComment = async event => {
    event.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setCommentError('');
    try {
      await onComment(ticket._id, message.trim(), internalNote);
      setMessage('');
    } catch (requestError) {
      setCommentError(requestError.response?.data?.message || 'Your reply could not be sent. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const uploadFile = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setCommentError('');
    try {
      await onAttachment(ticket._id, file);
    } catch (requestError) {
      setCommentError(requestError.response?.data?.message || 'Attachment upload failed. Please try again.');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  return <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="ticket-dialog" role="dialog" aria-modal="true" aria-labelledby="ticket-dialog-title" tabIndex="-1" ref={dialogRef}>
      <header className="dialog-header">
        <div><span className="eyebrow">TICKET · #{ticket.ticketNumber || ticket._id.slice(-6).toUpperCase()}</span><StatusBadge status={ticket.status} /></div>
        <button className="icon-button dialog-close" onClick={onClose} aria-label="Close ticket details"><Icon name="close" /></button>
      </header>
      <h2 id="ticket-dialog-title">{ticket.title}</h2>
      <p className="dialog-description">{ticket.description}</p>
      {error && <p className="form-error dialog-error" role="alert">{error}</p>}
      <div className="detail-grid">
        <div><span>Priority</span><PriorityBadge priority={ticket.priority} /></div>
        <div><span>Customer</span><strong>{ticket.customer?.name || 'Customer'}</strong></div>
        <div><span>Assigned to</span><strong>{ticket.assignedTo?.name || 'Unassigned'}</strong></div>
        <div><span>Category</span><strong>{ticket.category || 'General'}</strong></div>
      </div>
      {user.role === 'customer' && ['Resolved', 'Closed'].includes(ticket.status) && <button className="button button-quiet" onClick={() => onReopen(ticket._id)}>Reopen this ticket</button>}
      <ActivityTimeline events={ticket.activity} />
      {staff && <div className="ticket-controls">
        {user.role === 'employee' && !ticket.assignedTo && <button className="button button-primary" onClick={() => onUpdate(ticket._id, { assignedTo: user.id })}>Claim ticket</button>}
        <label className="field"><span>Status</span><select value={ticket.status} onChange={event => onUpdate(ticket._id, { status: event.target.value })}>{STATUSES.map(status => <option key={status}>{status}</option>)}</select></label>
        <label className="field"><span>Priority</span><select value={ticket.priority} onChange={event => onUpdate(ticket._id, { priority: event.target.value })}>{PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}</select></label>
        {['admin', 'manager'].includes(user.role) && <label className="field"><span>Assignee</span><select value={ticket.assignedTo?._id || ''} onChange={event => onUpdate(ticket._id, { assignedTo: event.target.value })}><option value="">Unassigned</option>{employees.map(employee => <option key={employee._id} value={employee._id}>{employee.name}</option>)}</select></label>}
      </div>}
      <section className="conversation">
        <div className="conversation-heading"><div><h3>Conversation</h3><p>Keep the next step clear for everyone.</p></div><span>{ticket.comments?.length || 0}</span></div>
        <div className="conversation-list">
          {!ticket.comments?.length ? <div className="conversation-empty">No replies yet. Start the conversation below.</div> : ticket.comments.map((comment, index) => <article className={`comment ${comment.isInternal ? 'comment-internal' : ''}`} key={comment._id || `${comment.createdAt}-${index}`}>
            <div className="comment-avatar">{comment.author?.name?.[0]?.toUpperCase() || 'U'}</div>
            <div className="comment-body"><div className="comment-meta"><strong>{comment.author?.name || 'User'}{comment.isInternal && <span className="internal-label">Internal note</span>}</strong><time>{comment.createdAt ? new Date(comment.createdAt).toLocaleString() : ''}</time></div><p>{comment.message}</p></div>
          </article>)}
        </div>
        {ticket.attachments?.length > 0 && <div className="attachment-list"><h4>Attachments</h4>{ticket.attachments.map(attachment => <button className="attachment-link" type="button" key={attachment._id} onClick={() => onDownload(attachment)}>{attachment.originalName}<span>{Math.ceil(attachment.size / 1024)} KB</span></button>)}</div>}
        {canReply && <label className="attachment-picker"><span>Add a PDF, JPEG, or PNG (max 5 MB)</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" disabled={uploading} onChange={uploadFile} />{uploading && <small>Uploading…</small>}</label>}
        {canReply ? <form className="comment-form" onSubmit={submitComment}>
          <label className="sr-only" htmlFor="comment-message">Write a reply</label>
          <input id="comment-message" placeholder="Write a thoughtful reply…" value={message} onChange={event => setMessage(event.target.value)} />
          <button className="button button-primary" type="submit" disabled={sending || !message.trim()}>{sending ? 'Sending…' : internalNote ? 'Add note' : 'Reply'}<Icon name="send" size={15} /></button>
        </form> : <p className="conversation-empty">Claim this ticket before replying.</p>}
        {staff && canReply && <label className="internal-toggle"><input type="checkbox" checked={internalNote} onChange={event => setInternalNote(event.target.checked)} /><span>Make this an internal note (only visible to support staff)</span></label>}
        {commentError && <p className="form-error" role="alert">{commentError}</p>}
      </section>
    </section>
  </div>;
}

function TeamDirectory({ employees, stats, loading }) {
  return <section className="content-card team-card">
    <div className="section-heading"><div><span className="eyebrow">PEOPLE</span><h2>Team directory</h2><p>Support teammates available for ticket assignment.</p></div><span className="count-pill">{employees.length} {employees.length === 1 ? 'teammate' : 'teammates'}</span></div>
    {loading ? <div className="ticket-skeletons"><div className="ticket-skeleton"><span /><span /><span /></div><div className="ticket-skeleton"><span /><span /><span /></div></div> : employees.length ? <div className="team-list">{employees.map(employee => {
      const workload = stats.find(item => item.id === employee._id) || {};
      return <article className="team-member" key={employee._id}>
      <span className="member-avatar">{employee.name?.[0]?.toUpperCase() || 'T'}</span>
      <span className="member-info"><strong>{employee.name}</strong><span>{employee.email}</span></span>
      <span className="member-workload"><strong>{workload.assigned || 0}</strong><small>assigned</small></span>
      <span className="member-workload"><strong>{workload.inProgress || 0}</strong><small>in progress</small></span>
      <span className="member-workload"><strong>{workload.critical || 0}</strong><small>critical</small></span>
    </article>;
    })}</div> : <div className="empty-state"><span className="empty-icon"><Icon name="users" /></span><h3>No teammates to show</h3><p>Employees and managers appear here when they are added to the workspace.</p></div>}
  </section>;
}

function UserManagement({ users, onReload, currentUser }) {
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'employee', department: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const createUser = async event => {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      await api.post('/users', form);
      setForm({ name: '', email: '', password: '', role: 'employee', department: '' });
      await onReload();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'User could not be created.');
    } finally {
      setPending(false);
    }
  };

  const updateUser = async (id, changes) => {
    setError('');
    try {
      await api.patch(`/users/${id}`, changes);
      await onReload();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'User could not be updated.');
    }
  };

  return <section className="content-card admin-users-card">
    <div className="section-heading"><div><span className="eyebrow">ADMINISTRATION</span><h2>Manage users</h2><p>Create staff accounts and manage access to the workspace.</p></div><span className="count-pill">{users.length} shown</span></div>
    <form className="user-create-form" onSubmit={createUser}>
      <label className="field"><span>Name</span><input required maxLength="100" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
      <label className="field"><span>Email</span><input type="email" required value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} /></label>
      <label className="field"><span>Temporary password</span><input type="password" minLength="8" maxLength="128" required value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} /></label>
      <label className="field"><span>Role</span><select value={form.role} onChange={event => setForm({ ...form, role: event.target.value })}>{['admin', 'manager', 'employee', 'customer'].map(role => <option key={role}>{role}</option>)}</select></label>
      <label className="field"><span>Department</span><input maxLength="80" value={form.department} onChange={event => setForm({ ...form, department: event.target.value })} /></label>
      <button className="button button-primary" type="submit" disabled={pending}>{pending ? 'Creating…' : 'Create user'}</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="managed-user-list">{users.map(account => <article className="managed-user" key={account._id}>
      <span className="member-avatar">{account.name?.[0]?.toUpperCase() || 'U'}</span>
      <span className="member-info"><strong>{account.name}</strong><span>{account.email}{account.isActive === false ? ' · Deactivated' : ''}</span></span>
      <select aria-label={`Role for ${account.name}`} value={account.role} onChange={event => updateUser(account._id, { role: event.target.value })}>{['admin', 'manager', 'employee', 'customer'].map(role => <option key={role}>{role}</option>)}</select>
      <button className="button button-quiet" disabled={String(account._id) === String(currentUser.id)} onClick={() => updateUser(account._id, { isActive: account.isActive === false })}>{account.isActive === false ? 'Reactivate' : 'Deactivate'}</button>
    </article>)}</div>
  </section>;
}

function CategoryManagement({ categories, onReload }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  const createCategory = async event => {
    event.preventDefault();
    setError('');
    try {
      await api.post('/categories', { name, description });
      setName('');
      setDescription('');
      await onReload();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Category could not be created.');
    }
  };

  const toggleCategory = async category => {
    setError('');
    try {
      await api.patch(`/categories/${category._id}`, { isActive: !category.isActive });
      await onReload();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Category could not be updated.');
    }
  };

  return <section className="content-card category-admin-card">
    <div className="section-heading"><div><span className="eyebrow">TICKET CONFIGURATION</span><h2>Manage categories</h2><p>Built-in categories stay available; custom categories can be deactivated.</p></div></div>
    <form className="category-create-form" onSubmit={createCategory}>
      <label className="field"><span>Category name</span><input required minLength="2" maxLength="60" value={name} onChange={event => setName(event.target.value)} /></label>
      <label className="field"><span>Description (optional)</span><input maxLength="240" value={description} onChange={event => setDescription(event.target.value)} /></label>
      <button className="button button-primary" type="submit">Add category</button>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="managed-user-list">{categories.map(category => <article className="managed-user" key={category._id || category.id}>
      <span className="member-info"><strong>{category.name}</strong><span>{category.description || (category.isSystem ? 'Built-in category' : 'Custom category')}</span></span>
      <span className={`category-state ${category.isActive ? 'category-active' : ''}`}>{category.isActive ? 'Active' : 'Inactive'}</span>
      {!category.isSystem && <button className="button button-quiet" onClick={() => toggleCategory(category)}>{category.isActive ? 'Deactivate' : 'Activate'}</button>}
    </article>)}</div>
  </section>;
}

function ProfileSettings({ user, onSaved, onPasswordChanged }) {
  const [form, setForm] = useState({ name: user.name || '', email: user.email || '', phone: user.phone || '', currentPassword: '', newPassword: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const save = async event => {
    event.preventDefault();
    setError('');
    setMessage('');
    setPending(true);
    try {
      const payload = { name: form.name, email: form.email, phone: form.phone };
      if (form.newPassword) {
        payload.currentPassword = form.currentPassword;
        payload.newPassword = form.newPassword;
      }
      const { data } = await api.patch('/auth/me', payload);
      onSaved(data.user);
      if (data.sessionInvalidated) {
        setMessage('Password updated. Please sign in again.');
        window.setTimeout(onPasswordChanged, 800);
      } else setMessage('Profile updated.');
      setForm(current => ({ ...current, currentPassword: '', newPassword: '' }));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Profile update failed.');
    } finally {
      setPending(false);
    }
  };

  return <section className="content-card profile-card">
    <div className="section-heading"><div><span className="eyebrow">ACCOUNT</span><h2>Your profile</h2><p>Update your contact details and password.</p></div></div>
    <form className="profile-form" onSubmit={save}>
      <label className="field"><span>Name</span><input required maxLength="100" value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
      <label className="field"><span>Email</span><input type="email" required value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} /></label>
      <label className="field"><span>Phone</span><input maxLength="30" value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} /></label>
      <label className="field"><span>Current password (required to change password)</span><input type="password" autoComplete="current-password" value={form.currentPassword} onChange={event => setForm({ ...form, currentPassword: event.target.value })} /></label>
      <label className="field"><span>New password</span><input type="password" minLength="8" maxLength="128" autoComplete="new-password" value={form.newPassword} onChange={event => setForm({ ...form, newPassword: event.target.value })} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      {message && <p className="form-success" role="status">{message}</p>}
      <button className="button button-primary" type="submit" disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</button>
    </form>
  </section>;
}

function Dashboard({ user, logout, onUserUpdated }) {
  const [tickets, setTickets] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [teamStats, setTeamStats] = useState([]);
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [categories, setCategories] = useState(['General', 'Technical', 'Billing', 'Account', 'Other']);
  const [categoryRecords, setCategoryRecords] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState('overview');
  const [ticketPage, setTicketPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [selected, setSelected] = useState(null);
  const [ticketLoading, setTicketLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [employeesLoading, setEmployeesLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [priorityFilter, setPriorityFilter] = useState('All priorities');
  const [form, setForm] = useState({ title: '', description: '', category: 'General', priority: 'Medium' });
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const [success, setSuccess] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [markingNotificationsRead, setMarkingNotificationsRead] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const createFormRef = useRef(null);
  const ticketSelection = useRef(0);
  const isStaff = ['admin', 'manager', 'employee'].includes(user.role);
  const canViewTeam = ['admin', 'manager'].includes(user.role);

  const loadTickets = useCallback(async () => {
    setTicketLoading(true);
    try {
      const requestPage = page === 'tickets' ? ticketPage : 1;
      const params = {
        meta: 'true',
        page: requestPage,
        limit: page === 'tickets' ? 25 : 6
      };
      if (page === 'tickets') {
        if (query.trim()) params.search = query.trim();
        if (statusFilter !== 'All statuses') params.status = statusFilter;
        if (priorityFilter !== 'All priorities') params.priority = priorityFilter;
      }
      const { data } = await api.get('/tickets', { params });
      setTickets(data.items || []);
      setPagination(data.pagination || null);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load tickets. Please try again.');
    } finally {
      setTicketLoading(false);
    }
  }, [page, ticketPage, query, statusFilter, priorityFilter]);

  const loadCategories = async () => {
    try {
      const { data } = await api.get('/categories');
      setCategoryRecords(data);
      setCategories(data.filter(item => item.isActive !== false).map(item => item.name));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load ticket categories.');
    }
  };

  const loadSummary = useCallback(async () => {
    try {
      const [statsResponse, analyticsResponse] = await Promise.all([
        api.get('/tickets/stats'),
        api.get('/analytics/overview')
      ]);
      setStats(statsResponse.data);
      setAnalytics(analyticsResponse.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to refresh ticket statistics.');
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications', { params: { limit: 8 } });
      setNotifications(data.items || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load notifications.');
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadTickets, 200);
    return () => window.clearTimeout(timer);
  }, [loadTickets]);

  useEffect(() => {
    loadSummary();
    loadNotifications();
    loadCategories();
    if (canViewTeam) {
      Promise.all([api.get('/tickets/meta/employees'), api.get('/analytics/team')])
        .then(([employeeResponse, teamResponse]) => {
          setEmployees(employeeResponse.data);
          setTeamStats(teamResponse.data);
        })
        .catch(requestError => setError(requestError.response?.data?.message || 'Unable to load the team directory.'))
        .finally(() => setEmployeesLoading(false));
    } else {
      setEmployeesLoading(false);
    }
  }, [user.role, isStaff, canViewTeam, loadSummary]);

  const activeTickets = stats?.open ?? 0;
  const inProgressTickets = stats?.inProgress ?? 0;
  const resolvedTickets = stats?.resolved ?? 0;
  const statusSummary = useMemo(() => STATUSES.map(status => ({
    status,
    count: analytics?.byStatus?.[status] || 0
  })), [analytics]);

  const filteredTickets = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return tickets.filter(ticket => {
      const matchesQuery = !normalizedQuery || [
        ticket.title,
        ticket.description,
        ticket.customer?.name,
        ticket.assignedTo?.name,
        ticket.category,
        ticket._id
      ].some(value => String(value || '').toLowerCase().includes(normalizedQuery));
      const matchesStatus = statusFilter === 'All statuses' || ticket.status === statusFilter;
      const matchesPriority = priorityFilter === 'All priorities' || ticket.priority === priorityFilter;
      return matchesQuery && matchesStatus && matchesPriority;
    });
  }, [tickets, query, statusFilter, priorityFilter]);

  const showTicket = async ticket => {
    const selection = ++ticketSelection.current;
    setSelected(ticket);
    setDialogError('');
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/tickets/${ticket._id}`);
      if (selection === ticketSelection.current) setSelected(data);
    } catch (requestError) {
      if (selection === ticketSelection.current)
        setDialogError(requestError.response?.data?.message || 'Unable to load ticket details.');
    } finally {
      if (selection === ticketSelection.current) setDetailLoading(false);
    }
  };

  const closeTicket = () => {
    ticketSelection.current += 1;
    setSelected(null);
    setDetailLoading(false);
    setDialogError('');
  };

  const createTicket = async event => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await api.post('/tickets', form);
      setForm({ title: '', description: '', category: 'General', priority: 'Medium' });
      setSuccess('Your support request has been submitted.');
      await Promise.all([loadTickets(), loadSummary()]);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Ticket creation failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateTicket = async (id, changes) => {
    setError('');
    setDialogError('');
    try {
      const { data } = await api.patch(`/tickets/${id}`, changes);
      setSelected(current => current?._id === id ? { ...current, ...data, comments: current.comments } : current);
      await Promise.all([loadTickets(), loadSummary()]);
    } catch (requestError) {
      setDialogError(requestError.response?.data?.message || 'Ticket update failed. Please try again.');
    }
  };

  const addComment = async (id, message, isInternal = false) => {
    const selection = ticketSelection.current;
    await api.post(`/tickets/${id}/comments`, { message, isInternal });
    const { data } = await api.get(`/tickets/${id}`);
    if (selection === ticketSelection.current) setSelected(data);
  };

  const addAttachment = async (id, file) => {
    const selection = ticketSelection.current;
    const body = new FormData();
    body.append('file', file);
    await api.post(`/attachments/ticket/${id}`, body);
    const { data } = await api.get(`/tickets/${id}`);
    if (selection === ticketSelection.current) setSelected(data);
  };

  const reopenTicket = async id => {
    const selection = ticketSelection.current;
    setDialogError('');
    try {
      await api.post(`/tickets/${id}/reopen`);
      const { data } = await api.get(`/tickets/${id}`);
      if (selection === ticketSelection.current) setSelected(data);
      await Promise.all([loadTickets(), loadSummary()]);
    } catch (requestError) {
      setDialogError(requestError.response?.data?.message || 'Ticket could not be reopened.');
    }
  };

  const downloadAttachment = async attachment => {
    try {
      const { data } = await api.get(attachment.downloadUrl, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = attachment.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setDialogError(requestError.response?.data?.message || 'Attachment could not be downloaded.');
    }
  };

  const loadUsers = async () => {
    try {
      const { data } = await api.get('/users?page=1&limit=100');
      setUsers(data.users || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load users.');
    }
  };

  const exportTickets = async () => {
    try {
      const { data } = await api.get('/analytics/reports/tickets.csv', { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'supportdesk-tickets.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Report export failed.');
    }
  };

  const markNotificationRead = async notification => {
    if (notification.readAt) return;
    try {
      await api.patch(`/notifications/${notification._id}/read`);
      setNotifications(current => current.map(item => item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item));
      setUnreadCount(count => Math.max(0, count - 1));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notification could not be marked read.');
    }
  };

  const markAllNotificationsRead = async () => {
    if (markingNotificationsRead) return;
    setMarkingNotificationsRead(true);
    try {
      await api.patch('/notifications/read-all');
      await loadNotifications();
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Notifications could not be marked read.');
    } finally {
      setMarkingNotificationsRead(false);
    }
  };

  const openNotification = async notification => {
    await markNotificationRead(notification);
    if (notification.ticket) {
      setCurrentPage('tickets');
      showTicket(notification.ticket);
    }
    setNotificationsOpen(false);
  };

  useEffect(() => {
    if (page === 'users' && user.role === 'admin') loadUsers();
  }, [page, user.role]);

  const setCurrentPage = nextPage => {
    setPage(nextPage);
    setTicketPage(1);
    setMenuOpen(false);
    setQuery('');
    setStatusFilter('All statuses');
    setPriorityFilter('All priorities');
  };

  const navigate = useNavigate();
  const finishLogout = () => {
    localStorage.removeItem('token');
    logout();
    navigate('/login');
  };
  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Your local session was cleared, but server logout could not be confirmed.');
    } finally {
      finishLogout();
    }
  };

  const pageTitle = page === 'team'
    ? 'Your people, in one place'
    : page === 'tickets'
      ? 'Every request, in focus'
      : page === 'users'
        ? 'People and access'
        : page === 'profile'
          ? 'Your account'
          : user.role === 'customer'
            ? 'Support that stays in sync'
            : user.role === 'employee'
              ? 'Your support workspace'
              : user.role === 'manager'
                ? 'Team support overview'
                : 'Support overview';
  const firstName = user.name?.trim().split(/\s+/)[0] || 'there';

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top">
        <Brand />
        <span className="workspace-switch"><span className="workspace-avatar">S</span><span><strong>Support team</strong><small>Workspace</small></span><span className="switch-caret">⌄</span></span>
        <button className="mobile-menu-button" onClick={() => setMenuOpen(open => !open)} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
      </div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        <span className="nav-section-label">WORKSPACE</span>
        <button className={`nav-item ${page === 'overview' ? 'nav-active' : ''}`} onClick={() => setCurrentPage('overview')} aria-current={page === 'overview' ? 'page' : undefined}><Icon name="grid" /><span>Overview</span></button>
        <button className={`nav-item ${page === 'tickets' ? 'nav-active' : ''}`} onClick={() => setCurrentPage('tickets')} aria-current={page === 'tickets' ? 'page' : undefined}><Icon name="ticket" /><span>Tickets</span><span className="nav-count">{analytics?.tickets ?? tickets.length}</span></button>
        {canViewTeam && <><span className="nav-section-label nav-section-spaced">MANAGE</span><button className={`nav-item ${page === 'team' ? 'nav-active' : ''}`} onClick={() => setCurrentPage('team')} aria-current={page === 'team' ? 'page' : undefined}><Icon name="users" /><span>Team directory</span></button></>}
        {user.role === 'admin' && <button className={`nav-item ${page === 'users' ? 'nav-active' : ''}`} onClick={() => setCurrentPage('users')} aria-current={page === 'users' ? 'page' : undefined}><Icon name="users" /><span>Manage users</span></button>}
        <span className="nav-section-label nav-section-spaced">ACCOUNT</span>
        <button className={`nav-item ${page === 'profile' ? 'nav-active' : ''}`} onClick={() => setCurrentPage('profile')} aria-current={page === 'profile' ? 'page' : undefined}><Icon name="users" /><span>Profile</span></button>
      </nav>
      <div className="sidebar-bottom">
        <div className="profile-block"><span className="profile-avatar">{firstName[0]?.toUpperCase()}</span><span className="profile-info"><strong>{user.name}</strong><small>{user.role}</small></span><button className="profile-logout" onClick={handleLogout} aria-label="Log out"><Icon name="logout" size={17} /></button></div>
        <p className="sidebar-caption">A little more clarity. Every day.</p>
      </div>
    </aside>

    <main className="main-shell">
      <header className="page-header">
        <div className="page-heading">
          <span className="eyebrow">{page === 'team' ? 'PEOPLE & PERMISSIONS' : page === 'tickets' ? 'SUPPORT INBOX' : 'YOUR WORKSPACE'}</span>
          <h1>{pageTitle}</h1>
          <p>{page === 'team' ? 'Meet the people helping customers move forward.' : `Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${firstName}. ${page === 'tickets' ? 'Find the right request and take the next step.' : 'Here is what needs your attention.'}`}</p>
        </div>
        <div className="header-actions">
          <span className="role-label"><span />{user.role}</span>
          {['admin', 'manager'].includes(user.role) && <button className="button button-quiet" onClick={exportTickets}>Export CSV</button>}
          <div className="notification-control">
            <button className="button button-quiet notification-button" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(open => !open)}>Notifications{unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}</button>
            {notificationsOpen && <section className="notification-popover" aria-label="Notifications">
              <div className="notification-heading"><strong>Notifications</strong><button type="button" className="text-button" onClick={markAllNotificationsRead} disabled={!unreadCount || markingNotificationsRead}>{markingNotificationsRead ? 'Marking…' : 'Mark all read'}</button></div>
              {!notifications.length ? <p className="notification-empty">You’re all caught up.</p> : notifications.map(notification => <button type="button" className={`notification-item ${notification.readAt ? '' : 'notification-unread'}`} key={notification._id} onClick={() => openNotification(notification)}>
                <strong>{notification.message}</strong><small>{notification.ticket?.ticketNumber || notification.ticket?.title || 'Workspace update'} · {new Date(notification.createdAt).toLocaleString()}</small>
              </button>)}
            </section>}
          </div>
          <button className="button button-quiet" onClick={() => Promise.all([loadTickets(), loadSummary()])} disabled={ticketLoading}><Icon name="refresh" size={16} /><span>Refresh</span></button>
          {!isStaff && <button className="button button-primary header-create" onClick={() => createFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Icon name="plus" size={16} /><span>New request</span></button>}
        </div>
      </header>

      {error && <div className="notice notice-error" role="alert"><span>{error}</span><button className="notice-dismiss" onClick={() => setError('')} aria-label="Dismiss error"><Icon name="close" size={16} /></button></div>}
      {success && <div className="notice notice-success" role="status"><Icon name="check" size={17} /><span>{success}</span><button className="notice-dismiss" onClick={() => setSuccess('')} aria-label="Dismiss message"><Icon name="close" size={16} /></button></div>}

      {page === 'team' && canViewTeam ? <TeamDirectory employees={employees} stats={teamStats} loading={employeesLoading} />
        : page === 'users' && user.role === 'admin' ? <div className="admin-management"><UserManagement users={users} onReload={loadUsers} currentUser={user} /><CategoryManagement categories={categoryRecords} onReload={loadCategories} /></div>
          : page === 'profile' ? <ProfileSettings user={user} onSaved={onUserUpdated} onPasswordChanged={finishLogout} />
            : <>
        <section className="stats-grid" aria-label="Ticket summary">
          <StatCard label="Total tickets" value={ticketLoading ? '—' : stats?.total ?? tickets.length} note={isStaff ? 'Across the workspace' : 'Raised by you'} icon="ticket" tone="lime" />
          <StatCard label="Needs attention" value={ticketLoading ? '—' : activeTickets} note="Open, pending or assigned" icon="clock" tone="amber" />
          <StatCard label="In progress" value={ticketLoading ? '—' : inProgressTickets} note="Being worked on now" icon="refresh" tone="blue" />
          <StatCard label="Resolved" value={ticketLoading ? '—' : resolvedTickets} note="Resolved or closed" icon="check" tone="green" />
        </section>

        {page === 'overview' && <div className="overview-grid">
          <section className="content-card pipeline-card">
            <div className="section-heading"><div><span className="eyebrow">AT A GLANCE</span><h2>Ticket pipeline</h2><p>A live view of requests by status.</p></div><span className="pipeline-total">{analytics?.tickets ?? 0}<small>total</small></span></div>
            <div className="pipeline-list">{statusSummary.map(item => {
              const percent = analytics?.tickets ? Math.round((item.count / analytics.tickets) * 100) : 0;
              return <div className="pipeline-row" key={item.status}>
                <div className="pipeline-meta"><span><i className={`pipeline-dot dot-${item.status.toLowerCase().replaceAll(' ', '-')}`} />{item.status}</span><strong>{item.count}</strong></div>
                <div className="pipeline-track"><span className={`pipeline-fill fill-${item.status.toLowerCase().replaceAll(' ', '-')}`} style={{ width: `${percent}%` }} /></div>
              </div>;
            })}</div>
          </section>
          <section className="content-card focus-card">
            <span className="focus-mark"><Icon name={isStaff ? 'users' : 'ticket'} size={19} /></span>
            <span className="eyebrow">{isStaff ? 'TEAM WORKSPACE' : 'NEED A HAND?'}</span>
            <h2>{isStaff ? 'Keep every handoff clear.' : 'We’re here to help.'}</h2>
            <p>{isStaff ? 'Open a ticket to review the full conversation, update its status, or assign the next owner.' : 'Share what is going on and our support team will follow up in your ticket conversation.'}</p>
            {isStaff && canViewTeam ? <button className="text-link" onClick={() => setCurrentPage('team')}>View team directory <Icon name="arrow" size={15} /></button> : !isStaff && <button className="button button-primary" onClick={() => createFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}><Icon name="plus" size={16} />Create a request</button>}
            <div className="focus-decoration" aria-hidden="true"><span /><span /><span /></div>
          </section>
        </div>}

        {!isStaff && page === 'overview' && <section className="content-card create-card" ref={createFormRef}>
          <div className="section-heading"><div><span className="eyebrow">START A CONVERSATION</span><h2>What can we help with?</h2><p>Give us a few details so we can get started.</p></div><span className="form-step"><span>01</span> NEW REQUEST</span></div>
          <form className="create-form" onSubmit={createTicket}>
            <label className="field"><span>Subject</span><input placeholder="A short summary of the issue" maxLength="120" required value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
            <div className="field-row">
              <label className="field"><span>Category</span><select value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}>{categories.map(category => <option key={category}>{category}</option>)}</select></label>
              <label className="field"><span>Priority</span><select value={form.priority} onChange={event => setForm({ ...form, priority: event.target.value })}>{PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}</select></label>
            </div>
            <label className="field"><span>Tell us more</span><textarea placeholder="Include any details that might help us resolve this…" rows="4" maxLength="5000" required value={form.description} onChange={event => setForm({ ...form, description: event.target.value })} /></label>
            <div className="form-footer"><span>We’ll keep all updates in your ticket conversation.</span><button className="button button-primary" type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit request'}<Icon name="arrow" size={16} /></button></div>
          </form>
        </section>}

        {page === 'tickets' && <section className="content-card filters-card">
          <div className="section-heading"><div><span className="eyebrow">TICKET MANAGEMENT</span><h2>{isStaff ? 'All support tickets' : 'Your requests'}</h2><p>Search requests and narrow the list by status or priority.</p></div><span className="count-pill">{pagination?.total || 0} {pagination?.total === 1 ? 'ticket' : 'tickets'}</span></div>
          <div className="filter-row">
            <label className="search-field"><Icon name="search" size={17} /><span className="sr-only">Search tickets</span><input value={query} onChange={event => { setQuery(event.target.value); setTicketPage(1); }} placeholder="Search tickets…" /></label>
            <label className="filter-select"><span className="sr-only">Filter by status</span><select value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setTicketPage(1); }}><option>All statuses</option>{STATUSES.map(status => <option key={status}>{status}</option>)}</select></label>
            <label className="filter-select"><span className="sr-only">Filter by priority</span><select value={priorityFilter} onChange={event => { setPriorityFilter(event.target.value); setTicketPage(1); }}><option>All priorities</option>{PRIORITIES.map(priority => <option key={priority}>{priority}</option>)}</select></label>
          </div>
        </section>}

        {page === 'overview' && <div className="section-heading ticket-section-heading"><div><span className="eyebrow">LATEST ACTIVITY</span><h2>{isStaff ? 'Recent tickets' : 'Your support requests'}</h2><p>Open any ticket to see the full conversation.</p></div><button className="text-link" onClick={() => setCurrentPage('tickets')}>View all tickets <Icon name="arrow" size={15} /></button></div>}
        <section className={`content-card tickets-card ${page === 'tickets' ? 'tickets-page-card' : ''}`}>
          {page === 'tickets' && <div className="ticket-card-heading"><h2>Tickets</h2><span>{filteredTickets.length} shown</span></div>}
          <TicketTable tickets={page === 'tickets' ? filteredTickets : tickets.slice(0, 6)} onSelect={showTicket} loading={ticketLoading} />
          {page === 'tickets' && pagination?.pages > 1 && <div className="pagination-controls"><button className="button button-quiet" disabled={ticketPage <= 1 || ticketLoading} onClick={() => setTicketPage(current => current - 1)}>Previous</button><span>Page {pagination.page} of {pagination.pages}</span><button className="button button-quiet" disabled={ticketPage >= pagination.pages || ticketLoading} onClick={() => setTicketPage(current => current + 1)}>Next</button></div>}
          {page === 'overview' && !ticketLoading && (pagination?.total || 0) > 6 && <button className="view-more" onClick={() => setCurrentPage('tickets')}>View all {pagination.total} tickets <Icon name="arrow" size={15} /></button>}
        </section>
      </>}
    </main>
    {selected && <TicketDialog ticket={selected} staff={isStaff} user={user} employees={employees} error={dialogError} onClose={closeTicket} onUpdate={updateTicket} onComment={addComment} onAttachment={addAttachment} onReopen={reopenTicket} onDownload={downloadAttachment} />}
    {detailLoading && selected && <div className="detail-loading" role="status">Loading conversation…</div>}
  </div>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!localStorage.getItem('token')) {
      setChecking(false);
      return;
    }
    api.get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setChecking(false));
  }, []);

  const login = nextUser => {
    setUser(nextUser);
    navigate('/');
  };

  const logout = () => setUser(null);

  if (checking) return <div className="app-loading"><span className="loading-mark"><span /></span><p>Opening your workspace…</p></div>;
  return <Routes>
    <Route path="/login" element={user ? <Navigate to="/" replace /> : <Auth onLogin={login} />} />
    <Route path="/reset-password" element={<Auth resetMode onLogin={login} />} />
    <Route path="*" element={user ? <Dashboard user={user} logout={logout} onUserUpdated={setUser} /> : <Navigate to="/login" replace />} />
  </Routes>;
}
