// backend/src/routes/stripe.ts
import { Router } from 'express';
import Stripe from 'stripe';
import { prisma } from '../db/client';
import { logger } from '../utils/logger';

export const stripeRoutes = Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

// Pricing table
const PLANS = {
  STARTER:  { priceId: process.env.STRIPE_PRICE_STARTER!,  amount: 4900 },
  PRO:      { priceId: process.env.STRIPE_PRICE_PRO!,      amount: 12900 },
  BUSINESS: { priceId: process.env.STRIPE_PRICE_BUSINESS!, amount: 29900 },
};

// ─── Create or update subscription ────────────────────────────────────────
stripeRoutes.post('/subscribe/:businessId', async (req, res) => {
  const { plan } = req.body;
  const business = await prisma.business.findUnique({ where: { id: req.params.businessId } });
  if (!business) return res.status(404).json({ error: 'Not found' });

  // Create Stripe customer if not exists
  let customerId = business.stripeCustomerId;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: business.email,
      name: business.name,
      metadata: { businessId: business.id },
    });
    customerId = customer.id;
    await prisma.business.update({ where: { id: business.id }, data: { stripeCustomerId: customerId } });
  }

  // Create checkout session
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    payment_method_types: ['card'],
    mode: 'subscription',
    line_items: [{ price: PLANS[plan as keyof typeof PLANS].priceId, quantity: 1 }],
    success_url: `${process.env.FRONTEND_URL}/admin/businesses/${business.id}?payment=success`,
    cancel_url: `${process.env.FRONTEND_URL}/admin/businesses/${business.id}?payment=cancelled`,
    metadata: { businessId: business.id, plan },
  });

  res.json({ url: session.url });
});

// ─── Stripe Webhook (raw body) ────────────────────────────────────────────
stripeRoutes.post('/webhook', async (req, res) => {
  const sig = req.headers['stripe-signature']!;
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    logger.error('Stripe webhook signature failed:', err);
    return res.status(400).send('Webhook Error');
  }

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const { businessId, plan } = session.metadata!;
      await prisma.business.update({
        where: { id: businessId },
        data: {
          plan: plan as any,
          status: 'ACTIVE',
          stripeSubscriptionId: session.subscription as string,
        },
      });
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      await prisma.business.updateMany({
        where: { stripeSubscriptionId: sub.id },
        data: { status: 'INACTIVE', plan: 'STARTER' },
      });
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      logger.warn(`Payment failed for customer: ${invoice.customer}`);
      // Could send email notification here
      break;
    }
  }

  res.json({ received: true });
});

// ─── Cancel subscription ──────────────────────────────────────────────────
stripeRoutes.post('/cancel/:businessId', async (req, res) => {
  const business = await prisma.business.findUnique({ where: { id: req.params.businessId } });
  if (!business?.stripeSubscriptionId) return res.status(404).json({ error: 'No subscription' });

  await stripe.subscriptions.cancel(business.stripeSubscriptionId);
  res.json({ success: true });
});

// ─── Billing portal ───────────────────────────────────────────────────────
stripeRoutes.post('/portal/:businessId', async (req, res) => {
  const business = await prisma.business.findUnique({ where: { id: req.params.businessId } });
  if (!business?.stripeCustomerId) return res.status(404).json({ error: 'No customer' });

  const session = await stripe.billingPortal.sessions.create({
    customer: business.stripeCustomerId,
    return_url: `${process.env.FRONTEND_URL}/admin/businesses/${business.id}`,
  });
  res.json({ url: session.url });
});
