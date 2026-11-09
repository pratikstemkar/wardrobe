import { fireEvent, render } from "@testing-library/react-native";

import { ShoppingForm } from "@/features/shopping/shopping-form";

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

describe("ShoppingForm", () => {
  it("will not submit without a name", async () => {
    const onSubmit = jest.fn();
    const { getByText } = await render(
      <ShoppingForm submitLabel="Add to list" onSubmit={onSubmit} />,
    );

    await fireEvent.press(getByText("Add to list"));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits the typed values, parsing the price", async () => {
    const onSubmit = jest.fn();
    const { getByPlaceholderText, getByText } = await render(
      <ShoppingForm submitLabel="Add to list" onSubmit={onSubmit} />,
    );

    await fireEvent.changeText(getByPlaceholderText("White oxford shirt"), "Linen shirt");
    await fireEvent.changeText(getByPlaceholderText("0.00"), "$42.50");
    await fireEvent.press(getByText("Add to list"));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Linen shirt",
        category: "top",
        priority: "medium",
        priceEstimate: 42.5,
      }),
    );
  });

  it("prefills from existing values", async () => {
    const { getByText, getByDisplayValue } = await render(
      <ShoppingForm
        submitLabel="Save changes"
        initialValues={{ name: "Boots", category: "footwear", priceEstimate: 80 }}
        onSubmit={jest.fn()}
      />,
    );

    expect(getByDisplayValue("Boots")).toBeTruthy();
    expect(getByDisplayValue("80")).toBeTruthy();
    expect(getByText("Save changes")).toBeTruthy();
  });
});
