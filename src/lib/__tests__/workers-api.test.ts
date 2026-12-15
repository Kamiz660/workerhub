import { describe, it, expect } from "vitest";
import {
  InsertWorkerSchema,
  normalizeIndianMobile,
  getOutOfStateLocationWarning,
  isSubmissionTooFast,
} from "../workers-api";

const baseValid = {
  name: "Arjun Nair",
  category: "electrician" as const,
  location: "Kochi",
  phone: "9876543210",
};

describe("InsertWorkerSchema validation and normalization", () => {
  describe("Indian mobile number validation", () => {
    it("accepts valid 10-digit numbers starting with 6, 7, 8, or 9", () => {
      for (const phone of ["6876543210", "7876543210", "8876543210", "9876543210"]) {
        const res = InsertWorkerSchema.safeParse({ ...baseValid, phone });
        expect(res.success).toBe(true);
        if (res.success) {
          expect(res.data.phone).toBe(phone);
        }
      }
    });

    it("normalizes +91, 91, leading 0, and formatting characters", () => {
      expect(normalizeIndianMobile("+91 98765-43210")).toBe("9876543210");
      expect(normalizeIndianMobile("91 98765 43210")).toBe("9876543210");
      expect(normalizeIndianMobile("09876543210")).toBe("9876543210");

      for (const raw of ["+91 98765 43210", "919876543210", "09876543210", "+91 (98765) 43210"]) {
        const res = InsertWorkerSchema.safeParse({ ...baseValid, phone: raw });
        expect(res.success).toBe(true);
        if (res.success) {
          expect(res.data.phone).toBe("9876543210");
        }
      }
    });

    it("rejects invalid numbers including numbers starting with 1-5", () => {
      for (const bad of [
        "19496259353",
        "1876543210",
        "5876543210",
        "0123456789",
        "9999999999",
        "98765",
      ]) {
        const res = InsertWorkerSchema.safeParse({ ...baseValid, phone: bad });
        expect(res.success).toBe(false);
      }
    });
  });

  describe("URL and promotional spam blocking", () => {
    const linkSamples = [
      "http://example.org",
      "HTTPS://spam.site",
      "www.workers.org",
      "wa.me/919876543210",
      "t.me/mychannel",
      "bestservice.com",
      "keralawork.in",
    ];

    it("blocks URLs in name, profession, bio, and services", () => {
      for (const sample of linkSamples) {
        expect(
          InsertWorkerSchema.safeParse({ ...baseValid, name: `Ravi ${sample}` }).success
        ).toBe(false);
        expect(
          InsertWorkerSchema.safeParse({ ...baseValid, profession: `Plumber ${sample}` }).success
        ).toBe(false);
        expect(
          InsertWorkerSchema.safeParse({ ...baseValid, bio: `Contact ${sample}` }).success
        ).toBe(false);
        expect(
          InsertWorkerSchema.safeParse({ ...baseValid, services: [`Repair ${sample}`] }).success
        ).toBe(false);
      }
    });

    it("blocks repeated-character spam while allowing natural repeated letters", () => {
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, name: "Raviaaaa" }).success
      ).toBe(false);
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, bio: "Great work xxxx" }).success
      ).toBe(false);
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, services: ["Wiring zzzz"] }).success
      ).toBe(false);

      expect(
        InsertWorkerSchema.safeParse({
          ...baseValid,
          name: "Sreejesh K.",
          location: "Koothattukulam",
          bio: "Success in residential wiring and repairs...",
        }).success
      ).toBe(true);
    });
  });

  describe("Name, profession, and location rules", () => {
    it("rejects numeric names and placeholder words, accepts valid Indian names", () => {
      expect(InsertWorkerSchema.safeParse({ ...baseValid, name: "Ravi 2" }).success).toBe(false);
      for (const placeholder of ["Test User", "DEMO", "asdf", "Qwerty"]) {
        expect(
          InsertWorkerSchema.safeParse({ ...baseValid, name: placeholder }).success
        ).toBe(false);
      }

      for (const validName of ["K. P. Nair", "Abdul-Samad", "Mary D'Souza", "വിഷ്ണു"]) {
        expect(
          InsertWorkerSchema.safeParse({ ...baseValid, name: validName }).success
        ).toBe(true);
      }
    });

    it("rejects vague state/country-only locations and warns without blocking out-of-state", () => {
      expect(InsertWorkerSchema.safeParse({ ...baseValid, location: "Kerala" }).success).toBe(false);
      expect(InsertWorkerSchema.safeParse({ ...baseValid, location: "india" }).success).toBe(false);

      for (const validLoc of ["Kochi", "Perumbavoor", "Kollam", "Vellore"]) {
        expect(
          InsertWorkerSchema.safeParse({ ...baseValid, location: validLoc }).success
        ).toBe(true);
      }

      expect(getOutOfStateLocationWarning("Vellore")).not.toBeNull();
      expect(getOutOfStateLocationWarning("Koothattukulam")).toBeNull();
    });

    it("validates profession when provided", () => {
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, profession: "" }).success
      ).toBe(true);
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, profession: "AB" }).success
      ).toBe(false);
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, profession: "1234" }).success
      ).toBe(false);
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, profession: "Demo Tech" }).success
      ).toBe(false);
      expect(
        InsertWorkerSchema.safeParse({ ...baseValid, profession: "Master Electrician" }).success
      ).toBe(true);
    });
  });

  describe("Minimum submission time helper", () => {
    it("flags elapsed times under 3 seconds and allows 3 seconds or more", () => {
      const now = 1_700_000_000_000;
      expect(isSubmissionTooFast(now - 2999, now)).toBe(true);
      expect(isSubmissionTooFast(now - 3000, now)).toBe(false);
      expect(isSubmissionTooFast(now - 5000, now)).toBe(false);
      expect(isSubmissionTooFast(undefined, now)).toBe(false);
    });
  });
});
