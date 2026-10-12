import { EmptyState } from "@/ui/empty-state";
import { render } from "@testing-library/react-native";

describe("EmptyState", () => {
  it("renders the title and description", async () => {
    const { getByText } = await render(
      <EmptyState title="Nothing here yet" description="Add your first item." />,
    );

    expect(getByText("Nothing here yet")).toBeTruthy();
    expect(getByText("Add your first item.")).toBeTruthy();
  });

  it("renders an action when provided", async () => {
    const { getByText } = await render(
      <EmptyState title="Empty" action={<EmptyState title="inner-action" />} />,
    );

    expect(getByText("inner-action")).toBeTruthy();
  });
});
