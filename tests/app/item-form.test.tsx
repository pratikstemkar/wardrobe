import { fireEvent, render, waitFor } from "@testing-library/react-native";

import { ItemForm } from "@/features/item/item-form";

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

describe("ItemForm", () => {
  it("shows a validation error when the name is empty", async () => {
    const onSubmit = jest.fn();
    const { getByText, queryByText } = await render(<ItemForm onSubmit={onSubmit} />);

    await fireEvent.press(getByText("Save item"));

    await waitFor(() => expect(getByText("Give this item a name")).toBeTruthy());
    expect(onSubmit).not.toHaveBeenCalled();
    expect(queryByText("Give this item a name")).toBeTruthy();
  });

  it("submits parsed values when the form is valid", async () => {
    const onSubmit = jest.fn();
    const { getByPlaceholderText, getByText } = await render(
      <ItemForm onSubmit={onSubmit} />,
    );

    await fireEvent.changeText(
      getByPlaceholderText("e.g. Navy oxford shirt"),
      "Navy oxford shirt",
    );
    await fireEvent.press(getByText("Save item"));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Navy oxford shirt",
        category: "top",
        primaryColor: "black",
        pattern: "solid",
        formality: 2,
        seasons: ["all"],
        fit: "unspecified",
      }),
    );
  });

  it("includes a custom label and a cancel action", async () => {
    const onCancel = jest.fn();
    const { getByText } = await render(
      <ItemForm onSubmit={jest.fn()} onCancel={onCancel} submitLabel="Save changes" />,
    );

    expect(getByText("Save changes")).toBeTruthy();
    await fireEvent.press(getByText("Cancel"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("lets the user pick a different category", async () => {
    const onSubmit = jest.fn();
    const { getByText, getByPlaceholderText } = await render(<ItemForm onSubmit={onSubmit} />);

    await fireEvent.changeText(getByPlaceholderText("e.g. Navy oxford shirt"), "Jeans");
    await fireEvent.press(getByText("Bottoms"));
    await fireEvent.press(getByText("Save item"));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ category: "bottom" }));
  });
});
