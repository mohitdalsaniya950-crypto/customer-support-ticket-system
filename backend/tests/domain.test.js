import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAllowedFile } from '../utils/fileSignatures.js';
import { canViewTicket, canWorkOnTicket, ticketFilterForUser, withTicketSearch } from '../utils/ticketAccess.js';
import { getSlaDeadlines, isOverdue } from '../services/sla.js';

test('file signature detection accepts supported formats and rejects mismatched bytes', () => {
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
  assert.equal(detectAllowedFile(png).mimeType, 'image/png');
  assert.equal(detectAllowedFile(Buffer.from('%PDF-1.7')).mimeType, 'application/pdf');
  assert.equal(detectAllowedFile(Buffer.from('not an image')), null);
});

test('ticket access keeps customer and employee scopes isolated', () => {
  const assigned = { customer: 'customer-1', assignedTo: 'employee-1', status: 'Assigned' };
  assert.equal(canViewTicket(assigned, { _id: 'customer-1', role: 'customer' }), true);
  assert.equal(canViewTicket(assigned, { _id: 'customer-2', role: 'customer' }), false);
  assert.equal(canViewTicket(assigned, { _id: 'employee-1', role: 'employee' }), true);
  assert.equal(canWorkOnTicket(assigned, { _id: 'employee-2', role: 'employee' }), false);
  assert.equal(canViewTicket({ ...assigned, assignedTo: null, status: 'Open' }, { _id: 'employee-2', role: 'employee' }), true);
  assert.equal(canViewTicket({ ...assigned, assignedTo: null, status: 'Closed' }, { _id: 'employee-2', role: 'employee' }), false);
});

test('employee ticket listing includes assigned work and only open unassigned work', () => {
  assert.deepEqual(ticketFilterForUser({ _id: 'employee-1', role: 'employee' }), {
    $or: [
      { assignedTo: 'employee-1' },
      { assignedTo: null, status: 'Open' }
    ]
  });
  assert.deepEqual(ticketFilterForUser({ _id: 'customer-1', role: 'customer' }), { customer: 'customer-1' });
});

test('employee search conditions preserve the employee ticket access scope', () => {
  const scope = ticketFilterForUser({ _id: 'employee-1', role: 'employee' });
  const filter = withTicketSearch(scope, 'reset.*password');
  assert.deepEqual(filter.$or, scope.$or);
  assert.deepEqual(filter.$and[0].$or[0].title, { $regex: 'reset\\.\\*password', $options: 'i' });
});

test('SLA deadlines use configured priority durations and overdue excludes completed tickets', () => {
  const savedResponse = process.env.SLA_HIGH_RESPONSE_HOURS;
  const savedResolution = process.env.SLA_HIGH_RESOLUTION_HOURS;
  try {
    process.env.SLA_HIGH_RESPONSE_HOURS = '2';
    process.env.SLA_HIGH_RESOLUTION_HOURS = '6';
    const createdAt = new Date('2025-01-01T00:00:00Z');
    const deadlines = getSlaDeadlines(createdAt, 'High');
    assert.equal(deadlines.firstResponseDueAt.getTime() - createdAt.getTime(), 2 * 60 * 60 * 1000);
    assert.equal(deadlines.resolutionDueAt.getTime() - createdAt.getTime(), 6 * 60 * 60 * 1000);
    assert.equal(isOverdue({ status: 'Open', resolutionDueAt: new Date(0) }), true);
    assert.equal(isOverdue({ status: 'Resolved', resolutionDueAt: new Date(0) }), false);
  } finally {
    if (savedResponse === undefined) delete process.env.SLA_HIGH_RESPONSE_HOURS;
    else process.env.SLA_HIGH_RESPONSE_HOURS = savedResponse;
    if (savedResolution === undefined) delete process.env.SLA_HIGH_RESOLUTION_HOURS;
    else process.env.SLA_HIGH_RESOLUTION_HOURS = savedResolution;
  }
});
