import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { StatusBadge } from "./status-badge";

describe("StatusBadge", () => {
  it("renders its children text", () => {
    render(<StatusBadge status="active">Active</StatusBadge>);
    expect(screen.getByText("Active")).toBeInTheDocument();
  });

  it("renders a leading status dot by default", () => {
    const { container } = render(
      <StatusBadge status="active">Active</StatusBadge>,
    );
    const dot = container.querySelector("span > span");
    expect(dot).not.toBeNull();
  });

  it("hides the dot when hideDot is set", () => {
    const { container } = render(
      <StatusBadge status="active" hideDot>
        Active
      </StatusBadge>,
    );
    const dot = container.querySelector("span > span");
    expect(dot).toBeNull();
  });

  it("applies status-specific styling for failed state", () => {
    render(<StatusBadge status="failed">Failed</StatusBadge>);
    const badge = screen.getByText("Failed");
    expect(badge.className).toMatch(/danger/);
  });
});
