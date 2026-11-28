import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/User.js';
import Category from './models/Category.js';
import Ticket from './models/Ticket.js';
import Counter from './models/Counter.js';
import Comment from './models/Comment.js';
import ActivityLog from './models/ActivityLog.js';
import Notification from './models/Notification.js';
import Attachment from './models/Attachment.js';

const DEMO_PASSWORD = 'Demo1234!';

await mongoose.connect(process.env.MONGO_URI);

async function ensureUser(profile) {
  const email = profile.email.toLowerCase();
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({
      ...profile,
      email,
      password: await bcrypt.hash(profile.password || DEMO_PASSWORD, 12)
    });
  } else {
    user.name = profile.name;
    user.role = profile.role;
    user.phone = profile.phone || '';
    user.department = profile.department || '';
    user.isActive = true;
    await user.save();
  }
  return user;
}

const admins = [];
const envAdminName = process.env.ADMIN_NAME?.trim();
const envAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const envAdminPassword = process.env.ADMIN_PASSWORD;
if (envAdminName && envAdminEmail && envAdminPassword) {
  admins.push(await ensureUser({
    name: envAdminName,
    email: envAdminEmail,
    password: envAdminPassword,
    role: 'admin',
    department: 'Executive Support'
  }));
}
admins.push(await ensureUser({
  name: 'Alex Morgan',
  email: 'admin@supportdesk.demo',
  role: 'admin',
  department: 'Platform Operations'
}));

const managers = [
  await ensureUser({ name: 'Priya Shah', email: 'priya.manager@supportdesk.demo', role: 'manager', department: 'Customer Operations' }),
  await ensureUser({ name: 'Daniel Kim', email: 'daniel.manager@supportdesk.demo', role: 'manager', department: 'Commerce Support' })
];

const employees = [
  await ensureUser({ name: 'Sofia Martinez', email: 'sofia.support@supportdesk.demo', role: 'employee', department: 'Payments' }),
  await ensureUser({ name: 'Marcus Johnson', email: 'marcus.support@supportdesk.demo', role: 'employee', department: 'Fulfillment' }),
  await ensureUser({ name: 'Emma Wilson', email: 'emma.support@supportdesk.demo', role: 'employee', department: 'Returns' }),
  await ensureUser({ name: 'Noah Brown', email: 'noah.support@supportdesk.demo', role: 'employee', department: 'Account & Security' })
];

const customerProfiles = [
  ['Olivia Chen', 'olivia.chen@example.com', '917-555-0101'],
  ['James Patel', 'james.patel@example.com', '917-555-0102'],
  ['Aisha Robinson', 'aisha.robinson@example.com', '917-555-0103'],
  ['Liam Thompson', 'liam.thompson@example.com', '917-555-0104'],
  ['Mia Garcia', 'mia.garcia@example.com', '917-555-0105'],
  ['Ethan Williams', 'ethan.williams@example.com', '917-555-0106'],
  ['Sophia Anderson', 'sophia.anderson@example.com', '917-555-0107'],
  ['Lucas Martin', 'lucas.martin@example.com', '917-555-0108'],
  ['Isabella Davis', 'isabella.davis@example.com', '917-555-0109'],
  ['Henry Taylor', 'henry.taylor@example.com', '917-555-0110']
];
const customers = [];
for (const [name, email, phone] of customerProfiles) {
  customers.push(await ensureUser({ name, email, phone, role: 'customer', department: 'Retail Customer' }));
}

const categories = [
  ['Orders', 'Order placement, modification, and cancellation'],
  ['Shipping & Delivery', 'Tracking, delays, and delivery issues'],
  ['Returns & Refunds', 'Returns, exchanges, and refund timelines'],
  ['Payments', 'Checkout, cards, charges, and invoices'],
  ['Account', 'Login, profile, and account security'],
  ['Promotions', 'Discounts, gift cards, and promotional codes']
];
for (const [name, description] of categories) {
  await Category.updateOne(
    { name },
    { $set: { name, description, isActive: true } },
    { upsert: true }
  );
}

const demoTicketData = [
  ['Payment declined for repeat customer', 'My card was declined during checkout even though it is active and has a sufficient balance. The order was not created.', 'Payments', 'High'],
  ['Package marked delivered but not received', 'Tracking shows delivery at 2:14 PM, but no package was left at my address or with a neighbor.', 'Shipping & Delivery', 'High'],
  ['Wrong size received in my order', 'I ordered a medium shirt but received an extra-large. I need help exchanging it for the correct size.', 'Returns & Refunds', 'Medium'],
  ['Promo code is not applying', 'The SAVE20 code appears valid, but checkout says it cannot be combined with items already in the cart.', 'Promotions', 'Medium'],
  ['Cannot access my account', 'Password reset completes, but I am still unable to sign in and receive an invalid credentials message.', 'Account', 'High'],
  ['Duplicate charge on credit card', 'My statement shows the same order charge twice. One charge is pending and I need it reviewed.', 'Payments', 'Critical'],
  ['Order cancellation request', 'Please cancel order before it ships. I no longer need the items and have not received a shipping confirmation.', 'Orders', 'Medium'],
  ['Delivery address is incorrect', 'I entered an old address by mistake and need to update it before the order leaves the warehouse.', 'Orders', 'High'],
  ['Refund has not arrived', 'A return was accepted twelve days ago, but I have not received the refund on my original payment method.', 'Returns & Refunds', 'High'],
  ['Gift card balance incorrect', 'A $100 gift card shows only $18 available after I placed one $82 order. The cart was correct at checkout.', 'Payments', 'Medium'],
  ['Tracking stopped updating', 'The latest tracking event was five days ago and the carrier label was created in the meantime.', 'Shipping & Delivery', 'Medium'],
  ['Unable to update saved address', 'The profile page keeps returning an error when I try to replace my old home address.', 'Account', 'Low'],
  ['Item missing from delivered package', 'The outer box arrived damaged and two of the four items from the packing slip were missing.', 'Shipping & Delivery', 'High'],
  ['Return label will not download', 'The PDF link opens an empty browser tab when I try to download the prepaid return label.', 'Returns & Refunds', 'Medium'],
  ['Order shows pending for several days', 'I placed the order Monday and it is still pending without a payment or fulfillment update.', 'Orders', 'Medium'],
  ['Two-factor code not arriving', 'No text or email verification code arrives for account sign-in. The code request times out.', 'Account', 'Critical'],
  ['Chargeback was opened incorrectly', 'I authorized the purchase, but my bank says the chargeback is still under review after a refund was issued.', 'Payments', 'High'],
  ['Express shipping not offered', 'Express delivery used to be available at my ZIP code, but it disappeared from checkout today.', 'Shipping & Delivery', 'Medium'],
  ['Damaged product received', 'The blender arrived with a cracked pitcher and exposed packaging; please advise whether to return or replace it.', 'Returns & Refunds', 'High'],
  ['Discount removed after address change', 'My promotion disappeared after I updated the delivery address on the checkout page.', 'Promotions', 'Medium'],
  ['Invoice is missing VAT information', 'The receipt needs VAT and billing address details for my company expense report.', 'Payments', 'Low'],
  ['Cannot split payment across gift cards', 'Checkout only allows one gift card, but I need to use two cards toward the order total.', 'Payments', 'Medium'],
  ['Order was shipped to the wrong store', 'The pickup confirmation says my order went to a location 40 miles from my selected store.', 'Shipping & Delivery', 'High'],
  ['Exchange item is unavailable', 'I requested a blue medium exchange, but the replacement page shows that option as unavailable.', 'Returns & Refunds', 'Low'],
  ['Tax is calculated incorrectly', 'The checkout tax does not match our local rate and is higher than the amount shown in the cart preview.', 'Payments', 'Medium'],
  ['Account email needs changing', 'I changed email providers and need to update the address used for orders and password recovery.', 'Account', 'Medium'],
  ['Order confirmation email not received', 'The order appears in my account, but I never received the confirmation or receipt by email.', 'Orders', 'Low'],
  ['Subscription renewal charged early', 'The monthly membership renewed three days before the billing date shown in account settings.', 'Payments', 'High'],
  ['Free shipping threshold changed', 'My cart qualifies for the advertised free shipping threshold, but shipping fees are still added.', 'Promotions', 'Medium'],
  ['Pickup order cannot be found', 'The store cannot locate my pickup order using the confirmation number or email address.', 'Orders', 'High'],
  ['Damaged outer packaging', 'The shipment box was crushed on arrival, although the item inside appears intact.', 'Shipping & Delivery', 'Low'],
  ['Partial refund missing', 'I received a $25 refund instead of the $40 partial refund agreed with the previous support agent.', 'Returns & Refunds', 'High'],
  ['Coupon says already used', 'This is my first order, but checkout says the welcome coupon has already been redeemed.', 'Promotions', 'Medium'],
  ['Password reset email delayed', 'The reset email did not arrive for nearly an hour and the previous reset link expired.', 'Account', 'Medium'],
  ['Cash-on-delivery option unavailable', 'The cash-on-delivery payment method disappeared even though it was available for my PIN code yesterday.', 'Payments', 'Medium'],
  ['Backordered item ETA changed', 'The estimated delivery moved from Friday to next month after the order was confirmed.', 'Orders', 'High'],
  ['Carrier claims attempted delivery', 'A delivery attempt was recorded while nobody was at home, and no notice was left.', 'Shipping & Delivery', 'Medium'],
  ['Refund went to old card', 'My original card expired, so I need the refund redirected to my replacement card.', 'Returns & Refunds', 'High'],
  ['Membership discount not shown', 'My membership tier is active, but the cart does not apply the listed 10 percent discount.', 'Promotions', 'Medium'],
  ['Checkout frozen on payment screen', 'The payment spinner remains visible after selecting a card and no confirmation appears.', 'Payments', 'Critical'],
  ['Change pickup contact name', 'The pickup confirmation has my old name. I need the store to accept the replacement person I provided.', 'Orders', 'Low'],
  ['International shipping options missing', 'A shipping destination that was supported last week no longer appears in the checkout list.', 'Shipping & Delivery', 'Medium'],
  ['Refund status changed unexpectedly', 'The refund portal now says cancelled even though I have not received funds or another communication.', 'Returns & Refunds', 'High'],
  ['Birthday reward not generated', 'My customer account is eligible for the birthday reward, but no reward appeared this month.', 'Promotions', 'Low'],
  ['Suspicious sign-in notification', 'I received a sign-in alert for a location I do not recognize and want the account secured.', 'Account', 'Critical'],
  ['Tax-exempt purchase rejected', 'Our organization checkout with a tax exemption certificate is rejected after billing address entry.', 'Payments', 'Medium'],
  ['Preorder charged but not reserved', 'The charge completed, but the order details show that the preordered item was not reserved.', 'Orders', 'High'],
  ['Signature-required package issue', 'I am unavailable during delivery hours and need to authorize release or choose a pickup location.', 'Shipping & Delivery', 'Medium'],
  ['Return window appears incorrect', 'The portal says the return window expired even though the 30-day period has not elapsed.', 'Returns & Refunds', 'Medium'],
  ['Referral credit missing', 'My friend placed an order using my referral link, but neither account received the advertised credit.', 'Promotions', 'Medium']
];

const demoCustomers = await User.find({ email: { $in: customerProfiles.map(([, email]) => email) } }).select('_id');
const oldDemoTicketIds = await Ticket.find({ customer: { $in: demoCustomers.map(user => user._id) } }).distinct('_id');
await Promise.all([
  Attachment.deleteMany({ ticket: { $in: oldDemoTicketIds } }),
  Comment.deleteMany({ ticket: { $in: oldDemoTicketIds } }),
  ActivityLog.deleteMany({ ticket: { $in: oldDemoTicketIds } }),
  Notification.deleteMany({ ticket: { $in: oldDemoTicketIds } }),
  Ticket.deleteMany({ customer: { $in: demoCustomers.map(user => user._id) } })
]);

const statuses = [
  ...Array(8).fill('Open'),
  ...Array(10).fill('Assigned'),
  ...Array(12).fill('In Progress'),
  ...Array(8).fill('Pending'),
  ...Array(7).fill('Resolved'),
  ...Array(5).fill('Closed')
];

let counter = await Counter.findById('tickets');
let ticketSequence = counter?.sequence || 0;

for (let index = 0; index < demoTicketData.length; index += 1) {
  const [title, description, category, priority] = demoTicketData[index];
  const status = statuses[index];
  const customer = customers[index % customers.length];
  const employee = employees[index % employees.length];
  const daysAgo = 55 - index;
  const createdAt = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
  const isOpen = status === 'Open';
  const isResolved = status === 'Resolved';
  const isClosed = status === 'Closed';
  ticketSequence += 1;
  const ticketNumber = `SUP-${String(ticketSequence).padStart(6, '0')}`;
  const ticket = await Ticket.create({
    ticketNumber,
    title,
    description,
    category,
    priority,
    status,
    customer: customer._id,
    assignedTo: isOpen ? null : employee._id,
    firstResponseAt: isOpen ? null : new Date(createdAt.getTime() + (2 + index % 5) * 60 * 60 * 1000),
    firstResponseDueAt: new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
    resolutionDueAt: new Date(createdAt.getTime() + (priority === 'Critical' ? 24 : priority === 'High' ? 48 : 72) * 60 * 60 * 1000),
    resolvedAt: isResolved || isClosed ? new Date(createdAt.getTime() + (18 + index % 20) * 60 * 60 * 1000) : null,
    closedAt: isClosed ? new Date(createdAt.getTime() + (42 + index % 24) * 60 * 60 * 1000) : null,
    createdAt,
    updatedAt: createdAt
  });

  await Ticket.collection.updateOne(
    { _id: ticket._id },
    { $set: { createdAt, updatedAt: createdAt } }
  );

  await ActivityLog.create({
    ticket: ticket._id,
    actor: customer._id,
    action: 'ticket_created',
    details: { status: 'Open', priority },
    createdAt,
    updatedAt: createdAt
  });

  if (!isOpen) {
    await ActivityLog.create({
      ticket: ticket._id,
      actor: managers[index % managers.length]._id,
      action: 'ticket_assigned',
      details: { assignee: employee.name },
      createdAt: new Date(createdAt.getTime() + 60 * 60 * 1000),
      updatedAt: new Date(createdAt.getTime() + 60 * 60 * 1000)
    });
  }

  const customerReply = await Comment.create({
    ticket: ticket._id,
    author: customer._id,
    message: `I also checked my account after submitting this request. ${description}`,
    isInternal: false,
    createdAt: new Date(createdAt.getTime() + 30 * 60 * 1000),
    updatedAt: new Date(createdAt.getTime() + 30 * 60 * 1000)
  });
  await ActivityLog.create({
    ticket: ticket._id,
    actor: customer._id,
    action: 'comment_added',
    details: { commentId: customerReply._id },
    createdAt: customerReply.createdAt,
    updatedAt: customerReply.updatedAt
  });

  if (!isOpen) {
    const staffReply = await Comment.create({
      ticket: ticket._id,
      author: employee._id,
      message: `Thanks for the details. I have reviewed the ${category.toLowerCase()} record and am checking the next steps with our operations team.`,
      isInternal: false,
      createdAt: new Date(createdAt.getTime() + 3 * 60 * 60 * 1000),
      updatedAt: new Date(createdAt.getTime() + 3 * 60 * 60 * 1000)
    });
    await ActivityLog.create({
      ticket: ticket._id,
      actor: employee._id,
      action: 'comment_added',
      details: { commentId: staffReply._id },
      createdAt: staffReply.createdAt,
      updatedAt: staffReply.updatedAt
    });
  }

  if (index % 4 === 0) {
    await Comment.create({
      ticket: ticket._id,
      author: employee._id,
      message: `Internal: verify account history and avoid issuing duplicate goodwill credit before the policy review is complete.`,
      isInternal: true,
      createdAt: new Date(createdAt.getTime() + 4 * 60 * 60 * 1000),
      updatedAt: new Date(createdAt.getTime() + 4 * 60 * 60 * 1000)
    });
  }

  await Notification.create({
    recipient: isOpen ? admins[0]._id : employee._id,
    actor: customer._id,
    ticket: ticket._id,
    type: 'ticket_created',
    message: isOpen ? 'A new support ticket was created.' : 'A customer replied to a support ticket.',
    readAt: index % 3 === 0 ? null : new Date(createdAt.getTime() + 8 * 60 * 60 * 1000),
    createdAt,
    updatedAt: createdAt
  });

  if (isResolved || isClosed) {
    await Notification.create({
      recipient: customer._id,
      actor: employee._id,
      ticket: ticket._id,
      type: 'ticket_resolved',
      message: 'Your support ticket has been resolved.',
      readAt: isClosed ? new Date(createdAt.getTime() + 50 * 60 * 60 * 1000) : null,
      createdAt: ticket.resolvedAt,
      updatedAt: ticket.resolvedAt
    });
  }

  if (index % 5 === 0) {
    await Notification.create({
      recipient: managers[index % managers.length]._id,
      actor: employee._id,
      ticket: ticket._id,
      type: 'ticket_updated',
      message: `Priority ${priority} ticket requires review: ${ticketNumber}.`,
      readAt: null,
      createdAt: new Date(createdAt.getTime() + 5 * 60 * 60 * 1000),
      updatedAt: new Date(createdAt.getTime() + 5 * 60 * 60 * 1000)
    });
  }
}

await Counter.findByIdAndUpdate('tickets', { $set: { sequence: ticketSequence } }, { upsert: true });

await mongoose.disconnect();

console.log(`Demo data ready: ${admins.length + managers.length + employees.length} staff users, ${customers.length} customers, ${demoTicketData.length} e-commerce tickets.`);
console.log(`Universal demo password: ${DEMO_PASSWORD}`);
