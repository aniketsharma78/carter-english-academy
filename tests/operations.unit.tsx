import { validOrigin } from "@/lib/origin";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { createHmac } from "node:crypto";
import RecordEditor from "@/components/record-editor";
import { parseCsv, toCsv } from "@/lib/csv";
import { priceFor } from "@/lib/pricing";
import { groundedAnswer } from "@/lib/study-result";
import { publicSettings } from "@/lib/site-settings";
import { zoomSignature } from "@/lib/webhook-signature";
vi.mock("@/components/video-upload", () => ({ default: () => null }));
describe("CSV import and exports", () => {
  it("supports quoted commas, escaped quotes, CRLF and multiline fields", () => {
    expect(
      parseCsv(
        '\ufefffull_name,email,course_id\r\n"Alex, Jr.",alex@example.com,ielts\r\n"Jo ""Jay""\nLee",jo@example.com,spoken',
      ),
    ).toEqual([
      { full_name: "Alex, Jr.", email: "alex@example.com", course_id: "ielts" },
      {
        full_name: 'Jo "Jay"\nLee',
        email: "jo@example.com",
        course_id: "spoken",
      },
    ]);
  });
  it("rejects broken rows and neutralises spreadsheet formulas", () => {
    expect(() => parseCsv('a,b\n"oops')).toThrow();
    expect(() => parseCsv("a,b\n1,2,3")).toThrow();
    expect(toCsv([{ name: '=IMPORTDATA("evil")' }])).toContain("'=IMPORTDATA");
  });
});
describe("Billing arithmetic", () => {
  it("uses minor-unit rounding and validates currencies and discounts", () => {
    expect(priceFor({ price: 8999 }, "INR", 10)).toEqual({
      currency: "INR",
      amount: 8099.1,
      minor: 809910,
    });
    expect(
      priceFor(
        { price: 8999, metadata: { internationalPrice: 99.99 } },
        "USD",
        10,
      ).minor,
    ).toBe(8999);
    expect(() => priceFor({ price: 10 }, "USD")).toThrow();
    expect(() => priceFor({ price: 10 }, "JPY")).toThrow();
    expect(() => priceFor({ price: 10 }, "INR", 101)).toThrow();
  });
});
describe("Source-grounded study results", () => {
  it("refuses answers without retrieved and cited sources", () => {
    expect(
      groundedAnswer({
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: "Unverified answer",
                annotations: [],
              },
            ],
          },
        ],
      }),
    ).toBeNull();
    expect(
      groundedAnswer({
        output: [
          { type: "file_search_call", results: [{ file_id: "file-1" }] },
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: "Answer",
                annotations: [{ type: "file_citation", file_id: "file-2" }],
              },
            ],
          },
        ],
      }),
    ).toBeNull();
  });
  it("returns cited teacher notes", () => {
    expect(
      groundedAnswer({
        output: [
          { type: "file_search_call", results: [{ file_id: "file-1" }] },
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: "Use a clear topic sentence.",
                annotations: [
                  {
                    type: "file_citation",
                    file_id: "file-1",
                    filename: "Writing notes.pdf",
                  },
                ],
              },
            ],
          },
        ],
      }),
    ).toEqual({
      text: "Use a clear topic sentence.",
      sources: ["Writing notes.pdf"],
    });
  });
});
describe("Public configuration and webhook boundaries", () => {
  it("does not publish secrets or unsafe colour/image values", () => {
    expect(
      publicSettings({
        brand: "Example",
        STRIPE_SECRET_KEY: "secret",
        color: "red;}body{display:none}",
        teacherPhoto: "javascript:alert(1)",
      }),
    ).toEqual({ brand: "Example" });
  });
  it("rejects stale and tampered Zoom events", () => {
    const raw = '{"event":"recording.completed"}',
      timestamp = "1700000000",
      secret = "test-secret";
    const signature =
      "v0=" +
      createHmac("sha256", secret)
        .update(`v0:${timestamp}:${raw}`)
        .digest("hex");
    expect(
      zoomSignature(raw, timestamp, signature, secret, 1700000000000),
    ).toBe(true);
    expect(
      zoomSignature(raw + "x", timestamp, signature, secret, 1700000000000),
    ).toBe(false);
    expect(
      zoomSignature(raw, timestamp, signature, secret, 1700000400000),
    ).toBe(false);
  });
});
describe("Visual teacher editor", () => {
  it("saves course pricing from labelled controls without exposing JSON", async () => {
    const save = vi.fn().mockResolvedValue({ ok: true });
    render(
      <RecordEditor
        table="courses"
        row={{
          id: "ielts",
          title: "IELTS",
          price: 100,
          metadata: { level: "Beginner", unknown_setting: "preserve" },
        }}
        tables={{ courses: [] }}
        fields={["id", "title", "price", "published", "metadata"]}
        busy={false}
        onClose={vi.fn()}
        onSave={save}
        onDelete={vi.fn()}
        notify={vi.fn()}
      />,
    );
    expect(screen.queryByText(/structured json/i)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("International price (USD)"), {
      target: { value: "49.99" },
    });
    fireEvent.change(screen.getByLabelText("Payment plan"), {
      target: { value: "installments" },
    });
    fireEvent.change(screen.getByLabelText("Number of monthly instalments"), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].metadata).toMatchObject({
      internationalPrice: 49.99,
      pricing: "installments",
      installment_count: 3,
      unknown_setting: "preserve",
    });
  });
  it("stores answer choices as an array", async () => {
    const save = vi.fn().mockResolvedValue({});
    render(
      <RecordEditor
        table="questions"
        row={{
          id: "question",
          prompt: "How many skills?",
          choices: ["Three", "Four"],
          type: "mcq",
        }}
        tables={{ courses: [], quizzes: [] }}
        fields={["prompt", "type", "choices"]}
        busy={false}
        onClose={vi.fn()}
        onSave={save}
        onDelete={vi.fn()}
        notify={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Choice 1"), {
      target: { value: "Two" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0].choices).toEqual(["Two", "Four"]);
  });
});

describe("Request origins", () => {
  it("accepts equivalent loopback hosts only in development", () => {
    const local = new Request("http://localhost:3000/api/demo-booking", {
      headers: { Origin: "http://127.0.0.1:3000" },
    });
    expect(validOrigin(local, undefined, false)).toBe(true);
    expect(validOrigin(local, "https://academy.example", true)).toBe(false);
    const remote = new Request("https://academy.example/api/checkout", {
      headers: { Origin: "https://evil.example" },
    });
    expect(validOrigin(remote, "https://academy.example/", true)).toBe(false);
    expect(
      validOrigin(
        new Request("https://academy.example/api/checkout", {
          headers: { Origin: "https://academy.example" },
        }),
        "https://academy.example/",
        true,
      ),
    ).toBe(true);
  });
});
