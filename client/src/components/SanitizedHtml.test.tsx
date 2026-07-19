import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import DOMPurify from "dompurify";
import { SanitizedHtml } from "./SanitizedHtml";

vi.mock("dompurify", () => ({
  default: { sanitize: vi.fn() },
}));

beforeEach(() => {
  vi.mocked(DOMPurify.sanitize).mockImplementation((html) => html as string);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("SanitizedHtml", () => {
  it("sanitizes the given HTML through DOMPurify before rendering it", () => {
    render(<SanitizedHtml html="<p>Hello <strong>world</strong></p>" />);

    expect(DOMPurify.sanitize).toHaveBeenCalledWith("<p>Hello <strong>world</strong></p>");
    expect(screen.getByText("world").tagName).toBe("STRONG");
  });

  it("renders DOMPurify's sanitized output rather than the raw input", () => {
    vi.mocked(DOMPurify.sanitize).mockReturnValue("<p>Cleaned</p>");

    render(<SanitizedHtml html="<script>window.__xss = true;</script>" />);

    expect(screen.getByText("Cleaned")).toBeInTheDocument();
    expect(document.querySelector("script")).not.toBeInTheDocument();
  });

  it("applies the given className to the wrapper", () => {
    render(<SanitizedHtml html="<p>Hi</p>" className="text-sm text-gray-500" />);

    expect(screen.getByText("Hi").parentElement).toHaveClass("text-sm", "text-gray-500");
  });
});
