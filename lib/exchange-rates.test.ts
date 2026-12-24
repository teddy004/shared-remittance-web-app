/** @jest-environment node */
import { readFileSync } from "fs";
import { join } from "path";
import { getBankExchangeRates } from "./exchange-rates";

// A bank missing here silently falls back to a hard-coded rate when sending money.
it("has a rate for every bank on the send money page", async () => {
  const page = readFileSync(
    join(process.cwd(), "app/dashboard/send/amount/page.tsx"),
    "utf8"
  );
  const list = page.split("const ETHIOPIAN_BANKS = [")[1].split("];")[0];
  const banks = [...list.matchAll(/value: "(\w+)"/g)].map((match) => match[1]);

  expect(banks).toHaveLength(8);
  expect(Object.keys(await getBankExchangeRates()).sort()).toEqual(banks.sort());
});
