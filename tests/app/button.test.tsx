import { fireEvent, render } from "@testing-library/react-native";

import { Button } from "@/ui/button";

import { mockColors } from "./theme-mock";

jest.mock("@/theme", () => ({
  useTheme: () => ({
    paletteId: "warm",
    appearance: "light",
    colors: mockColors,
    vars: {},
    setPaletteId: jest.fn(),
  }),
}));

describe("Button", () => {
  it("renders its label", async () => {
    const { getByText } = await render(<Button label="Save" />);
    expect(getByText("Save")).toBeTruthy();
  });

  it("calls onPress when pressed", async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<Button label="Save" onPress={onPress} />);

    await fireEvent.press(getByText("Save"));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("does not call onPress when disabled", async () => {
    const onPress = jest.fn();
    const { getByText } = await render(
      <Button label="Save" onPress={onPress} disabled />,
    );

    await fireEvent.press(getByText("Save"));

    expect(onPress).not.toHaveBeenCalled();
  });

  it("hides the label while loading", async () => {
    const { queryByText } = await render(<Button label="Save" loading />);
    expect(queryByText("Save")).toBeNull();
  });

  it("centres the label and lets the button grow instead of clipping it", async () => {
    // A long label must wrap inside a taller button rather than being clipped
    // by a fixed height (which left only the first word visible).
    const { getByRole, getByText } = await render(<Button size="sm" label="Wear today" />);

    const classes = getByRole("button").props.className.split(" ");
    expect(classes).toContain("min-h-9");
    expect(classes).not.toContain("h-9");
    expect(getByText("Wear today").props.className).toContain("text-center");
  });
});
