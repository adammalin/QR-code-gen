import { describe, expect, it } from "vitest";
import { createPayload, isOrnlDestination, normalizeUrl } from "./data";

describe("QR payload builders", () => {
  it("normalizes a web address", () => {
    expect(normalizeUrl("ornl.gov")).toBe("https://ornl.gov");
    expect(normalizeUrl("http://example.com")).toBe("http://example.com");
  });

  it("flags likely ORNL access constraints without rejecting a destination", () => {
    for (const url of ["ornl.sharepoint.com/sites/example", "https://ORNL-MY.SharePoint.com.", "https://intranet.ornl.gov:8080/"]) {
      expect(isOrnlDestination(url)).toBe(true);
      expect(createPayload("url", { url }).error).toBeNull();
    }
  });

  it("does not flag the public home page, unrelated tenants, lookalikes or invalid URLs", () => {
    for (const url of ["ornl.gov", "www.ornl.gov", "example.sharepoint.com", "https://intranet.ornl.gov.example.org", "https://example.org/?redirect=ornl.sharepoint.com", "https://ornl.sharepoint.com@example.org", "mailto:user@ornl.gov", ""]) {
      expect(isOrnlDestination(url)).toBe(false);
    }
  });

  it("creates an encoded email payload", () => {
    expect(
      createPayload("email", {
        email: "hello@example.com",
        subject: "Hello there",
        body: "A short note",
      }).value,
    ).toBe("mailto:hello@example.com?subject=Hello+there&body=A+short+note");
  });

  it("escapes reserved Wi-Fi characters", () => {
    expect(
      createPayload("wifi", {
        ssid: "Lab;Guest",
        security: "WPA",
        password: "a:b,c",
        hidden: true,
      }).value,
    ).toBe("WIFI:T:WPA;S:Lab\\;Guest;P:a\\:b\\,c;H:true;;");
  });

  it("builds a vCard without empty optional lines", () => {
    const payload = createPayload("contact", {
      contactName: "Ada Lovelace",
      organization: "",
      contactPhone: "",
      contactEmail: "ada@example.com",
      contactUrl: "",
    }).value;
    expect(payload).toContain("FN:Ada Lovelace");
    expect(payload).toContain("EMAIL:ada@example.com");
    expect(payload).not.toContain("ORG:");
    expect(payload).not.toContain("URL:");
  });

  it("validates contact websites before encoding them", () => {
    const contactName = "Ada Lovelace";
    for (const contactUrl of ["ftp://example.invalid", "http://["]) {
      expect(createPayload("contact", { contactName, contactUrl }).error).toBe("Enter a valid contact website.");
    }
    const contactUrl = "ornl.sharepoint.com/sites/scan-test";
    const payload = createPayload("contact", { contactName, contactUrl });
    expect(payload.error).toBeNull();
    expect(payload.value).toContain(`URL:https://${contactUrl}\n`);
  });

  it("rejects out-of-range coordinates", () => {
    expect(createPayload("location", { latitude: "91", longitude: "0" }).error).toMatch(
      /latitude/i,
    );
  });

  it("does not coerce blank coordinates to zero", () => {
    expect(createPayload("location", { latitude: "", longitude: "" }).error).toMatch(
      /latitude/i,
    );
  });
});
