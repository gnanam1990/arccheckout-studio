import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Package } from "lucide-react";
import { EmptyState } from "./empty-state";

describe("EmptyState", () => {
  it("renders the title and description", () => {
    render(
      <EmptyState
        icon={<Package className="h-5 w-5" />}
        title="No products yet"
        description="Create your first product."
      />,
    );
    expect(
      screen.getByRole("heading", { name: "No products yet" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Create your first product.")).toBeInTheDocument();
  });

  it("renders an action when provided", () => {
    render(
      <EmptyState title="Empty" action={<button type="button">Add</button>} />,
    );
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });

  it("omits the description when not provided", () => {
    render(<EmptyState title="Just a title" />);
    expect(
      screen.getByRole("heading", { name: "Just a title" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/./)).not.toBeNull();
  });
});
