/** @jest-environment node */
import { POST as login } from "./auth/login/route";
import { POST as register } from "./auth/register/route";
import { GET as getRecipients } from "./recipients/route";
import { POST as cancelRequest } from "./requests/[id]/cancel/route";
import { GET as getRequests, POST as createRequest } from "./requests/route";
import { POST as calculateFees } from "./send/calculate-fees/route";
import { POST as confirmSend } from "./send/confirm/route";
import { POST as initiateSend } from "./send/initiate/route";
import { GET as getTransaction } from "./transactions/[id]/route";
import { GET as getTransactions } from "./transactions/route";
import { GET as getBalance } from "./wallet/balance/route";

const request = (token?: string, body?: unknown) =>
  new Request("http://localhost/", {
    method: body ? "POST" : "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: body ? JSON.stringify(body) : undefined,
  }) as any;

const cancel = (id: string, token?: string) =>
  cancelRequest(request(token), { params: { id } });

// Must run first: nothing has logged in yet, as after a server restart.
it("serves data before anyone has logged in", async () => {
  expect((await getBalance(request())).status).toBe(200);
  expect((await getRecipients(request())).status).toBe(200);
});

it("returns 401 without a valid session", async () => {
  for (const token of [undefined, "demo_token"]) {
    expect((await getTransactions(request(token))).status).toBe(401);
    expect((await getRequests(request(token))).status).toBe(401);
    expect((await cancel("req-001", token)).status).toBe(401);
  }
});

it("lists and cancels with the logged-in user's token", async () => {
  const session = await (
    await login(request(undefined, { email: "a@example.com", password: "x" }))
  ).json();
  const token = session.data.token;

  const transactions = await getTransactions(request(token));
  expect(transactions.status).toBe(200);
  expect((await transactions.json()).data.length).toBeGreaterThan(0);

  const created = await (
    await createRequest(
      request(token, {
        fromName: "A",
        fromEmail: "b@example.com",
        amount: 5,
        purpose: "Test",
        dueDate: new Date(Date.now() + 86_400_000).toISOString(),
      })
    )
  ).json();
  const id = created.data.id;

  expect((await cancel(id, token)).status).toBe(200);
  expect((await cancel(id, token)).status).toBe(400);

  const requests = await (await getRequests(request(token))).json();
  expect(requests.data.find((r: any) => r.id === id).status).toBe("cancelled");
}, 15_000);

it("accepts the token issued at sign-up", async () => {
  const body = { email: "new@example.com", password: "x", fullName: "New", phone: "" };
  const session = await (await register(request(undefined, body))).json();

  const transactions = await getTransactions(request(session.data.token));
  expect(transactions.status).toBe(200);
});

it("converts ETB 1 to 1 and checks the ETB balance", async () => {
  // The demo wallet holds $50 and 200,000 ETB
  const send = async (amount: number, currency: string) =>
    (
      await initiateSend(
        request(undefined, { recipientId: "1", amount, currency })
      )
    ).status;
  expect(await send(1000, "ETB")).toBe(200);
  expect(await send(200_000, "ETB")).toBe(200); // no fee by default
  expect(await send(200_001, "ETB")).toBe(400);
  expect(await send(1000, "USD")).toBe(400);
  expect(await send(20, "USD")).toBe(200);

  const fees = await (
    await calculateFees(request(undefined, { amount: 1000, currency: "ETB" }))
  ).json();
  expect(fees.data).toMatchObject({ exchangeRate: 1, convertedAmount: 1000, fee: 0 });
});

describe("confirming a transfer", () => {
  const start = async (body: object) =>
    (
      await (
        await initiateSend(request(undefined, { recipientId: "1", ...body }))
      ).json()
    ).data?.transactionId;
  const confirm = (transactionId: string) =>
    confirmSend(request(undefined, { transactionId, otp: "000000" }));
  const balance = async () => (await (await getBalance(request())).json()).data;

  it("debits the right balance once and records the transfer", async () => {
    const before = await balance();
    const usd = await start({
      amount: 20,
      currency: "USD",
      exchangeRate: 149.8,
      bank: "cbe",
      message: `  For\nschool   fees ${"x".repeat(300)}`,
    });
    expect((await balance()).usd).toBe(before.usd); // nothing taken yet

    // Two confirmations at the same time, then one more
    const results = await Promise.all([confirm(usd), confirm(usd)]);
    results.push(await confirm(usd));
    const bodies = await Promise.all(results.map((r) => r.json()));
    expect(bodies[0].data).toMatchObject({
      id: usd,
      amount: 20,
      currency: "USD",
      fee: 0,
      exchangeRate: 149.8,
      recipientName: "Tigist Alemu",
    });
    expect(new Set(bodies.map((b) => b.data.referenceNumber)).size).toBe(1);

    const etb = await start({ amount: 1000, currency: "ETB" });
    await confirm(etb);

    const after = await balance();
    expect(after.usd).toBeCloseTo(before.usd - 20, 5);
    expect(after.etb).toBeCloseTo(before.etb - 1000, 5);

    const session = await (
      await login(request(undefined, { email: "a@example.com", password: "x" }))
    ).json();
    const history = await (
      await getTransactions(request(session.data.token))
    ).json();
    const ids = history.data.map((t: any) => t.id);
    expect(ids.slice(0, 2)).toEqual([etb, usd]);
    expect(ids.filter((id: string) => id === usd)).toHaveLength(1);

    // Everything the receipt page shows
    const receipt = await getTransaction(request(session.data.token), {
      params: { id: usd },
    });
    expect((await receipt.json()).data).toMatchObject({
      recipientPhone: "+251-911-234567",
      recipientAccount: "1000123456789",
      bankName: "Commercial Bank of Ethiopia (CBE)",
      message: `For school fees ${"x".repeat(184)}`,
      referenceNumber: bodies[0].data.referenceNumber,
    });
  }, 20_000);

  it("rejects unknown, unaffordable and invalid transfers", async () => {
    expect((await confirm("made-up")).status).toBe(400);

    // Both fit the balance when started, but not one after the other
    const { usd } = await balance();
    const amount = Math.floor(usd - 3);
    const [first, second] = [
      await start({ amount, currency: "USD" }),
      await start({ amount, currency: "USD" }),
    ];
    expect((await confirm(first)).status).toBe(200);
    const left = (await balance()).usd;
    expect((await confirm(second)).status).toBe(400);
    expect((await balance()).usd).toBe(left);

    expect(await start({ amount: "5", currency: "ETB" })).toBeUndefined();
    expect(await start({ amount: 5, currency: "EUR" })).toBeUndefined();
  }, 20_000);
});
