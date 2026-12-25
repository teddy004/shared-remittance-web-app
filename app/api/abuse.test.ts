/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST as login } from "./auth/login/route";
import { POST as buyGift } from "./gifts/purchase/route";
import { POST as invest } from "./investments/invest/route";
import { POST as createTransaction } from "./transactions/route";
import { GET as getProfile, PATCH as updateProfile } from "./user/profile/route";
import { GET as getBalance } from "./wallet/balance/route";
import { POST as topUp } from "./wallet/topup/route";

jest.setTimeout(30_000);

const request = (token?: string, body?: object, method = "POST") =>
  new NextRequest("http://localhost/api", {
    method: body ? method : "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: body && JSON.stringify(body),
  });

const logIn = async () => {
  const res = await login(
    request(undefined, { email: "abuse@example.com", password: "x" })
  );
  return (await res.json()).data.token as string;
};

const balance = async () => {
  // The route takes no arguments today; pass the request in case it ever does
  const res = await (getBalance as (r: NextRequest) => Promise<Response>)(
    request()
  );
  const { usd, etb } = (await res.json()).data;
  return { usd, etb };
};

it("gives every login a long, different token", async () => {
  const [first, second] = [await logIn(), await logIn()];
  expect(first).toMatch(/^mock_token_[0-9a-f]{64}$/);
  expect(second).not.toBe(first);
});

it("lets users edit their profile but not their KYC status or identity", async () => {
  const token = await logIn();
  const before = (await (await getProfile(request(token))).json()).data;

  const res = await updateProfile(
    request(
      token,
      {
        name: "New Name",
        address: "1 Main St",
        kycStatus: "rejected",
        id: "999",
        email: "someone@else.com",
        phone: "+10000000000",
        nationality: { not: "text" },
      },
      "PATCH"
    )
  );
  expect(res.status).toBe(200);

  const after = (await (await getProfile(request(token))).json()).data;
  expect(after).toEqual({ ...before, name: "New Name", address: "1 Main St" });
});

it("never moves money for impossible quantities or amounts", async () => {
  const token = await logIn();
  const before = await balance();

  for (const quantity of [-5, 0, 0.5, "2", null]) {
    const res = await buyGift(
      request(token, {
        productId: "1",
        recipientId: "1",
        quantity,
        deliveryType: "home_delivery",
      })
    );
    expect([quantity, (await res.json()).error?.code]).toEqual([
      quantity,
      "GIFT_004",
    ]);
  }

  for (const amount of [-5, 0, "50", null, [7]]) {
    for (const res of [
      await topUp(request(token, { amount, paymentMethod: "card" })),
      await createTransaction(
        request(token, { recipientId: "1", amount, currency: "USD" })
      ),
      await invest(request(token, { productId: "1", amount })),
    ]) {
      expect([amount, res.status]).toEqual([amount, 400]);
    }
  }

  const otherCurrency = await createTransaction(
    request(token, { recipientId: "1", amount: 5, currency: "EUR" })
  );
  expect(otherCurrency.status).toBe(400);

  expect(await balance()).toEqual(before);
});
