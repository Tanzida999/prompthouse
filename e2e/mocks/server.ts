/**
 * Local stand-in for Stripe and Resend, used ONLY by the Playwright suite.
 *
 * - Stripe API (the app's SDK is pointed here with STRIPE_API_BASE):
 *   POST /v1/customers, POST /v1/checkout/sessions
 * - A fake hosted checkout page: GET /pay/:id shows "Pay", POST /pay/:id
 *   sends a correctly SIGNED `checkout.session.completed` webhook to the app
 *   (so the real signature check runs) and redirects to success_url.
 * - Resend API (RESEND_BASE_URL): POST /emails is recorded; tests read the
 *   outbox with GET /__emails?to=… .
 *
 * Run: node e2e/mocks/server.ts (Playwright starts it for you).
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomBytes } from "node:crypto";
import Stripe from "stripe";

const PORT = Number(process.env.MOCK_PORT ?? 4010);
const APP_URL = process.env.APP_URL ?? "http://localhost:3100";
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? "whsec_e2e_local_test_secret";
const LIFETIME_AMOUNT = 14900;

type Session = {
  id: string;
  metadata: Record<string, string>;
  amount: number;
  currency: string;
  success_url: string;
  cancel_url: string;
  customer: string | null;
  paid: boolean;
};
type Email = { to: string[]; subject: string; html: string; at: number };

const sessions = new Map<string, Session>();
const emails: Email[] = [];
const signer = new Stripe("sk_test_mock_signer");
const id = (prefix: string) => `${prefix}_${randomBytes(12).toString("hex")}`;

/** Stripe sends application/x-www-form-urlencoded with bracket keys: a[b][0][c]=v. */
function parseStripeForm(body: string) {
  const out: Record<string, unknown> = {};
  for (const [key, value] of new URLSearchParams(body)) {
    const parts = key.replace(/\]/g, "").split("[");
    let node = out as Record<string, unknown>;
    parts.forEach((part, i) => {
      if (i === parts.length - 1) node[part] = value;
      else node = (node[part] ??= {}) as Record<string, unknown>;
    });
  }
  return out;
}

const read = (req: IncomingMessage) =>
  new Promise<string>((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => resolve(data));
  });

const send = (res: ServerResponse, status: number, body: unknown, type = "application/json") => {
  res.writeHead(status, { "content-type": type });
  res.end(type === "application/json" ? JSON.stringify(body) : String(body));
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function deliverWebhook(session: Session) {
  const event = {
    id: id("evt"),
    object: "event",
    type: "checkout.session.completed",
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: session.id,
        object: "checkout.session",
        payment_status: "paid",
        status: "complete",
        amount_total: session.amount,
        currency: session.currency,
        created: Math.floor(Date.now() / 1000),
        customer: session.customer,
        payment_intent: id("pi"),
        metadata: session.metadata,
        customer_details: { email: null },
      },
    },
  };
  const payload = JSON.stringify(event);
  const signature = signer.webhooks.generateTestHeaderString({ payload, secret: WEBHOOK_SECRET });
  const res = await fetch(`${APP_URL}/api/webhooks/stripe`, {
    method: "POST",
    headers: { "content-type": "application/json", "stripe-signature": signature },
    body: payload,
  });
  if (!res.ok) throw new Error(`webhook rejected: ${res.status} ${await res.text()}`);
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://localhost:${PORT}`);
  const path = url.pathname;
  try {
    // ---- Stripe API ------------------------------------------------------
    if (req.method === "POST" && path === "/v1/customers") {
      await read(req);
      return send(res, 200, { id: id("cus"), object: "customer" });
    }
    if (req.method === "POST" && path === "/v1/checkout/sessions") {
      const p = parseStripeForm(await read(req)) as {
        metadata?: Record<string, string>;
        line_items?: Record<string, { price?: string; price_data?: { unit_amount?: string; currency?: string } }>;
        success_url: string;
        cancel_url: string;
        customer?: string;
      };
      const item = p.line_items?.["0"];
      const metadata = p.metadata ?? {};
      const amount = item?.price_data?.unit_amount
        ? Number(item.price_data.unit_amount)
        : metadata.kind === "lifetime"
          ? LIFETIME_AMOUNT
          : 2900;
      const session: Session = {
        id: id("cs_test"),
        metadata,
        amount,
        currency: item?.price_data?.currency ?? "usd",
        success_url: p.success_url,
        cancel_url: p.cancel_url,
        customer: p.customer ?? null,
        paid: false,
      };
      sessions.set(session.id, session);
      return send(res, 200, { id: session.id, object: "checkout.session", url: `http://localhost:${PORT}/pay/${session.id}` });
    }

    // ---- Fake hosted checkout --------------------------------------------
    const pay = path.match(/^\/pay\/(cs_test_[a-f0-9]+)$/);
    if (pay) {
      const session = sessions.get(pay[1]);
      if (!session) return send(res, 404, "Unknown session", "text/plain");
      if (req.method === "GET") {
        return send(
          res,
          200,
          `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Mock checkout</title></head>
<body><main><h1>Mock checkout</h1><p>Amount: ${(session.amount / 100).toFixed(2)} ${escapeHtml(session.currency.toUpperCase())}</p>
<form method="post"><button type="submit">Pay</button></form>
<a href="${escapeHtml(session.cancel_url)}">Cancel</a></main></body></html>`,
          "text/html",
        );
      }
      if (req.method === "POST") {
        if (!session.paid) {
          await deliverWebhook(session);
          session.paid = true;
        }
        res.writeHead(303, { location: session.success_url.replace("{CHECKOUT_SESSION_ID}", session.id) });
        return res.end();
      }
    }

    // ---- Resend API --------------------------------------------------------
    if (req.method === "POST" && path === "/emails") {
      const body = JSON.parse(await read(req)) as { to: string | string[]; subject: string; html?: string };
      emails.push({ to: [body.to].flat(), subject: body.subject, html: body.html ?? "", at: Date.now() });
      return send(res, 200, { id: id("email") });
    }
    if (req.method === "GET" && path === "/__emails") {
      const to = url.searchParams.get("to")?.toLowerCase();
      return send(res, 200, to ? emails.filter((e) => e.to.some((t) => t.toLowerCase() === to)) : emails);
    }
    if (req.method === "GET" && path === "/__health") return send(res, 200, { ok: true });

    return send(res, 404, { error: { message: `mock: no route for ${req.method} ${path}` } });
  } catch (err) {
    console.error("[mock]", err);
    return send(res, 500, { error: { message: (err as Error).message } });
  }
});

server.listen(PORT, () => console.log(`[mock] Stripe/Resend stand-in on http://localhost:${PORT}`));
