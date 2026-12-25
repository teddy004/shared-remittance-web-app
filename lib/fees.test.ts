/** @jest-environment node */
import { apiClient } from "./api-client";
import { getServiceFee, PARTNER_FEES } from "./fees";

afterEach(() => {
  delete PARTNER_FEES.dashen;
});

it("is free by default", () => {
  for (const amount of [1, 100, 101, 5000]) {
    expect(getServiceFee(amount, "USD")).toBe(0);
    expect(getServiceFee(amount, "ETB", "cbe")).toBe(0);
  }
});

it("uses a partner's own fee, and only for that partner", () => {
  PARTNER_FEES.dashen = { percent: 0.5, flatUsd: 1, flatEtb: 50 };
  expect(getServiceFee(200, "USD", "dashen")).toBe(2);
  expect(getServiceFee(1000, "ETB", "dashen")).toBe(55);
  expect(getServiceFee(200, "USD", "awash")).toBe(0);
});

it("charges the partner's fee on a transfer", async () => {
  PARTNER_FEES.dashen = { flatUsd: 1.5 };
  const before = (await apiClient.wallet.getBalance()).data!.usd;
  const started = await apiClient.sendMoney.initiate(undefined, {
    recipientId: "1",
    amount: 10,
    currency: "USD",
    bank: "dashen",
  });
  const done = await apiClient.sendMoney.confirm(
    undefined,
    started.data!.transactionId
  );
  expect(done.data!.fee).toBe(1.5);
  const after = (await apiClient.wallet.getBalance()).data!.usd;
  expect(after).toBeCloseTo(before - 11.5, 5);
}, 20_000);
