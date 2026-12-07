import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { DEMO_MENU_ITEMS, DEMO_TABLES } from '@hotelos/shared';
import { createApp } from '../src/app.js';
import { MemoryStore } from '../src/services/memoryStore.js';

const MANAGER_TOKEN = 'test-token-manager-MGR-01';
const ADMIN_TOKEN = 'test-token-restaurant_admin-ADM-01';
const CHEF_TOKEN = 'test-token-chef-CHF-01';
const WAITER_A_TOKEN = 'test-token-waiter-WTR-A';
const WAITER_B_TOKEN = 'test-token-waiter-WTR-B';
const SUPER_ADMIN_TOKEN = 'test-token-super-admin';

describe('SmartServe API End-to-End Domain & RBAC Workflows', () => {
  it('supports multi-customer QR sessions without duplicating table sessions and isolates tables', async () => {
    const app = createApp(new MemoryStore());

    // Two diners scan Table 06 QR (available table)
    const scan1 = await request(app)
      .post('/api/v1/customer/qr/resolve')
      .send({ qrToken: 'vsc-qr-table-06-v1', guestName: 'Diner One' })
      .expect(200);

    const scan2 = await request(app)
      .post('/api/v1/customer/qr/resolve')
      .send({ qrToken: 'vsc-qr-table-06-v1', guestName: 'Diner Two' })
      .expect(200);

    // Same active tableSession, distinct guestSessions
    expect(scan1.body.tableSession.id).toBe(scan2.body.tableSession.id);
    expect(scan1.body.guestSession.id).not.toBe(scan2.body.guestSession.id);

    // Diner One places an order with Starter + Main Course + Dessert
    const idempotencyKey = 'order-t06-idem-0001';
    const orderPayload = {
      idempotencyKey,
      specialNotes: 'Starters hot please',
      items: [
        { menuItemId: DEMO_MENU_ITEMS[0]!.id, quantity: 1 }, // Paneer Tikka (starters)
        { menuItemId: DEMO_MENU_ITEMS[3]!.id, quantity: 1 }, // Paneer Butter Masala (main_course)
        { menuItemId: DEMO_MENU_ITEMS[9]!.id, quantity: 2 }, // Gulab Jamun (desserts)
      ],
    };

    const placed = await request(app)
      .post('/api/v1/customer/orders')
      .set('x-guest-session-token', scan1.body.guestToken)
      .send(orderPayload)
      .expect(201);

    expect(placed.body.deduplicated).toBe(false);
    const courses = placed.body.order.courses;
    const starter = courses.find((c: any) => c.courseType === 'starters');
    const main = courses.find((c: any) => c.courseType === 'main_course');
    const dessert = courses.find((c: any) => c.courseType === 'desserts');

    expect(starter.status).toBe('pending');
    expect(main.status).toBe('held');
    expect(dessert.status).toBe('held');

    // Duplicate retry with same idempotencyKey deduplicates cleanly
    const retry = await request(app)
      .post('/api/v1/customer/orders')
      .set('x-guest-session-token', scan1.body.guestToken)
      .send(orderPayload)
      .expect(200);
    expect(retry.body.deduplicated).toBe(true);
    expect(retry.body.order.id).toBe(placed.body.order.id);

    // Diner Two at the SAME table sees the order with isMine=false
    const state2 = await request(app)
      .get('/api/v1/customer/session/state')
      .set('x-guest-session-token', scan2.body.guestToken)
      .expect(200);
    const sharedOrder = state2.body.orders.find((o: any) => o.id === placed.body.order.id);
    expect(sharedOrder).toBeTruthy();
    expect(sharedOrder.isMine).toBe(false);

    // Guest at Table 02 CANNOT release Table 06's course (cross-table isolation)
    const scanTable02 = await request(app)
      .post('/api/v1/customer/qr/resolve')
      .send({ qrToken: 'vsc-qr-table-02-v1', guestName: 'Table 2 Guest' })
      .expect(200);

    await request(app)
      .post(`/api/v1/customer/orders/${placed.body.order.id}/courses/main_course/release`)
      .set('x-guest-session-token', scanTable02.body.guestToken)
      .expect(403);
  });

  it('enforces course priority, partial ready status, customer course release, and KDS sync', async () => {
    const app = createApp(new MemoryStore());

    const scan = await request(app)
      .post('/api/v1/customer/qr/resolve')
      .send({ qrToken: 'vsc-qr-table-05-v1', guestName: 'Ananya' })
      .expect(200);

    const placed = await request(app)
      .post('/api/v1/customer/orders')
      .set('x-guest-session-token', scan.body.guestToken)
      .send({
        idempotencyKey: 'course-flow-idem-001',
        items: [
          { menuItemId: DEMO_MENU_ITEMS[0]!.id, quantity: 1 },
          { menuItemId: DEMO_MENU_ITEMS[3]!.id, quantity: 1 },
        ],
      })
      .expect(201);

    const orderId = placed.body.order.id;
    const starterCourse = placed.body.order.courses.find((c: any) => c.courseType === 'starters');
    const mainCourse = placed.body.order.courses.find((c: any) => c.courseType === 'main_course');

    // Waiter cannot accept kitchen order
    await request(app)
      .patch(`/api/v1/kitchen/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${WAITER_A_TOKEN}`)
      .expect(403);

    // Chef accepts order and prepares/completes starters
    await request(app)
      .patch(`/api/v1/kitchen/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${CHEF_TOKEN}`)
      .expect(200);

    await request(app)
      .patch(`/api/v1/kitchen/courses/${starterCourse.id}/status`)
      .set('Authorization', `Bearer ${CHEF_TOKEN}`)
      .send({ status: 'preparing' })
      .expect(200);

    const afterStarterReady = await request(app)
      .patch(`/api/v1/kitchen/courses/${starterCourse.id}/status`)
      .set('Authorization', `Bearer ${CHEF_TOKEN}`)
      .send({ status: 'ready' })
      .expect(200);

    // Crucial: entire order is partially_ready, NOT completed/ready while Main Course is held
    expect(afterStarterReady.body.order.status).toBe('partially_ready');

    // Customer releases Main Course
    const released = await request(app)
      .post(`/api/v1/customer/orders/${orderId}/courses/main_course/release`)
      .set('x-guest-session-token', scan.body.guestToken)
      .expect(200);
    const updatedMain = released.body.order.courses.find((c: any) => c.courseType === 'main_course');
    expect(updatedMain.status).toBe('released');

    // Chef prepares & marks item ready inside Main Course -> course derives ready
    await request(app)
      .patch(`/api/v1/kitchen/items/${updatedMain.items[0].id}/status`)
      .set('Authorization', `Bearer ${CHEF_TOKEN}`)
      .send({ status: 'ready' })
      .expect(200);

    // Waiter marks both ready courses served -> order becomes served
    await request(app)
      .patch(`/api/v1/waiter/courses/${starterCourse.id}/served`)
      .set('Authorization', `Bearer ${WAITER_A_TOKEN}`)
      .expect(200);

    const finalOrder = await request(app)
      .patch(`/api/v1/waiter/courses/${mainCourse.id}/served`)
      .set('Authorization', `Bearer ${WAITER_A_TOKEN}`)
      .expect(200);
    expect(finalOrder.body.order.status).toBe('served');
  });

  it('routes service requests to assigned waiter only and authenticates hardware webhooks', async () => {
    const app = createApp(new MemoryStore());

    const scan = await request(app)
      .post('/api/v1/customer/qr/resolve')
      .send({ qrToken: 'vsc-qr-table-05-v1' })
      .expect(200);

    // Table 05 belongs to Waiter A in demo seed
    const reqRes = await request(app)
      .post('/api/v1/customer/service-requests')
      .set('x-guest-session-token', scan.body.guestToken)
      .send({
        idempotencyKey: 'svc-water-t05-001',
        requestType: 'water',
        quantity: 2,
      })
      .expect(201);

    const reqId = reqRes.body.request.id;

    // Waiter B cannot accept Waiter A's table request
    await request(app)
      .patch(`/api/v1/waiter/requests/${reqId}/status`)
      .set('Authorization', `Bearer ${WAITER_B_TOKEN}`)
      .send({ status: 'accepted' })
      .expect(403);

    // Waiter A accepts and completes
    await request(app)
      .patch(`/api/v1/waiter/requests/${reqId}/status`)
      .set('Authorization', `Bearer ${WAITER_A_TOKEN}`)
      .send({ status: 'accepted' })
      .expect(200);

    const completed = await request(app)
      .patch(`/api/v1/waiter/requests/${reqId}/status`)
      .set('Authorization', `Bearer ${WAITER_A_TOKEN}`)
      .send({ status: 'completed' })
      .expect(200);
    expect(completed.body.request.status).toBe('completed');

    // Hardware device webhook authentication check
    await request(app)
      .post('/api/v1/hardware/events')
      .set('x-device-uid', 'SS-BTN-T05-0091')
      .set('x-device-key', 'wrong-secret')
      .send({ idempotencyKey: 'hw-bad-001', buttonKey: 'button_2' })
      .expect(401);

    const hwOk = await request(app)
      .post('/api/v1/hardware/events')
      .set('x-device-uid', 'SS-BTN-T05-0091')
      .set('x-device-key', 'test-device-secret')
      .send({ idempotencyKey: 'hw-good-001', buttonKey: 'button_2', quantity: 3 })
      .expect(201);
    expect(hwOk.body.request.requestType).toBe('extra_roti');
    expect(hwOk.body.request.source).toBe('hardware_button');
  });

  it('prevents unpaid table closure, enforces payment verification & QR rotation, and blocks unauthorized roles', async () => {
    const app = createApp(new MemoryStore());

    // Role checks
    await request(app).get('/api/v1/manager/overview').expect(401);
    await request(app)
      .get('/api/v1/super-admin/overview')
      .set('Authorization', `Bearer ${MANAGER_TOKEN}`)
      .expect(403);
    await request(app)
      .get('/api/v1/super-admin/overview')
      .set('Authorization', `Bearer ${SUPER_ADMIN_TOKEN}`)
      .expect(200);

    // Table 05 has active unpaid orders -> closing must fail with 409 UNPAID_BILL
    const table05Id = DEMO_TABLES[4]!.id;
    await request(app)
      .post(`/api/v1/manager/tables/${table05Id}/close`)
      .set('Authorization', `Bearer ${MANAGER_TOKEN}`)
      .expect(409);

    // Customer initiates payment -> pending_verification only (not paid)
    const scan = await request(app)
      .post('/api/v1/customer/qr/resolve')
      .send({ qrToken: 'vsc-qr-table-05-v1' })
      .expect(200);

    const initPay = await request(app)
      .post('/api/v1/customer/payments/initiate')
      .set('x-guest-session-token', scan.body.guestToken)
      .send({ method: 'online_gateway' })
      .expect(201);
    expect(initPay.body.payment.status).toBe('pending_verification');

    // Waiter cannot authorize discounts
    await request(app)
      .post(`/api/v1/billing/sessions/${scan.body.tableSession.id}/generate`)
      .set('Authorization', `Bearer ${WAITER_A_TOKEN}`)
      .send({ discountAmount: 100, discountReason: 'Unauthorized' })
      .expect(403);

    // Manager applies discount, verifies Cash payment, and closes table
    const billRes = await request(app)
      .post(`/api/v1/billing/sessions/${scan.body.tableSession.id}/generate`)
      .set('Authorization', `Bearer ${MANAGER_TOKEN}`)
      .send({ discountAmount: 100, discountReason: 'Guest courtesy' })
      .expect(200);

    const payRes = await request(app)
      .post('/api/v1/billing/payments/verify-manual')
      .set('Authorization', `Bearer ${MANAGER_TOKEN}`)
      .send({
        billId: billRes.body.bill.id,
        method: 'cash',
        amount: billRes.body.bill.finalAmount,
        providerReference: 'CASH-DRAWER-1',
      })
      .expect(201);
    expect(payRes.body.bill.status).toBe('paid');

    const closed = await request(app)
      .post(`/api/v1/manager/tables/${table05Id}/close`)
      .set('Authorization', `Bearer ${MANAGER_TOKEN}`)
      .expect(200);
    expect(closed.body.table.status).toBe('available');

    // Old guest session token is now invalid after table closure
    await request(app)
      .get('/api/v1/customer/session/state')
      .set('x-guest-session-token', scan.body.guestToken)
      .expect(401);

    // Admin QR rotation invalidates previous guest token
    const scanT02 = await request(app)
      .post('/api/v1/customer/qr/resolve')
      .send({ qrToken: 'vsc-qr-table-02-v1' })
      .expect(200);

    await request(app)
      .post(`/api/v1/admin/tables/${DEMO_TABLES[1]!.id}/rotate-qr`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
      .expect(200);

    await request(app)
      .get('/api/v1/customer/session/state')
      .set('x-guest-session-token', scanT02.body.guestToken)
      .expect(401);
  });
});
