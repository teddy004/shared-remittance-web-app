/** @jest-environment node */
import { POST as login } from "./auth/login/route";
import { POST as register } from "./auth/register/route";
import { GET as getRecipients } from "./recipients/route";
import { POST as cancelRequest } from "./requests/[id]/cancel/route";
import { GET as getRequests, POST as createRequest } from "./requests/route";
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
