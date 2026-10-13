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
});
