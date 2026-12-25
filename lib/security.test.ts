/** @jest-environment node */
import { POST as sendOTP } from "@/app/api/auth/otp/send/route";
import { POST as createRecipient } from "@/app/api/recipients/route";
import { apiClient } from "./api-client";
import {
  generateReferenceNumber,
  secureRandomDigits,
  secureRandomInt,
} from "./secure-random";

const post = (body: unknown) =>
  new Request("http://localhost/", {
    method: "POST",
    body: JSON.stringify(body),
  }) as any;

describe("secure random values", () => {
  afterEach(() => jest.restoreAllMocks());

  it("discards values that would bias the result", () => {
    const values = [2 ** 32 - 1, 7];
    const spy = jest
      .spyOn(globalThis.crypto, "getRandomValues")
      .mockImplementation((buffer: any) => {
        buffer[0] = values.shift()!;
        return buffer;
      });

    expect(secureRandomInt(10)).toBe(7);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it("keeps leading zeros and the reference format", () => {
    jest
      .spyOn(globalThis.crypto, "getRandomValues")
      .mockImplementation((buffer: any) => {
        buffer[0] = 42;
        return buffer;
      });

    expect(secureRandomDigits(6)).toBe("000042");
    expect(generateReferenceNumber("MKT")).toBe("ZMN-MKT-000042");
    expect(generateReferenceNumber()).toMatch(/^ZMN-\d{4}-000042$/);
  });

  it("rejects invalid ranges", () => {
    expect(() => secureRandomInt(0)).toThrow(RangeError);
    expect(() => secureRandomInt(2 ** 32 + 1)).toThrow(RangeError);
  });
});

describe("sensitive data", () => {
  let logged: string;

  beforeEach(() => {
    logged = "";
    for (const method of ["log", "info", "warn", "error"] as const) {
      jest.spyOn(console, method).mockImplementation((...args) => {
        logged += JSON.stringify(args);
      });
    }
  });
  afterEach(() => jest.restoreAllMocks());

  it("does not return or log the OTP from the API route", async () => {
    const generated = jest.spyOn(apiClient.auth, "sendOTP");
    const response = await sendOTP(post({ email: "private@example.com" }));
    const body = await response.json();
    const { data } = await generated.mock.results[0].value;

    expect(data.code).toMatch(/^\d{6}$/);
    expect(body.success).toBe(true);
    expect(body.data).toEqual({ message: "OTP sent successfully" });
    expect(logged).not.toContain(data.code);
    expect(logged).not.toContain("private@example.com");
  });

  it("does not log recipient details", async () => {
    await apiClient.auth.login({ email: "private@example.com", password: "x" });
    const recipient = {
      name: "Private Person",
      phone: "+251911000111",
      accountNumber: "9988776655",
      accountType: "bank",
      country: "Ethiopia",
    };
    const created = await createRecipient(post(recipient));
    await createRecipient(post({ ...recipient, phone: "12345" }));
    await createRecipient(post({ ...recipient, name: "" }));

    expect(created.status).toBe(200);
    expect(logged).toBe("");
  });
});
