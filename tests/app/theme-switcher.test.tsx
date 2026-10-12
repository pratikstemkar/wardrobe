import { fireEvent, render } from "@testing-library/react-native";

import { ThemeSwitcher } from "@/ui/theme-switcher";

import { mockColors } from "./theme-mock";

const mockSetMode = jest.fn();

jest.mock("@/theme", () => ({
  useTheme: () => ({
    mode: "system",
    scheme: "light",
    colors: mockColors,
    vars: {},
    setMode: mockSetMode,
  }),
}));

describe("ThemeSwitcher", () => {
  beforeEach(() => {
    mockSetMode.mockClear();
  });

  it("renders the three theme modes", async () => {
    const { getByText } = await render(<ThemeSwitcher />);

    expect(getByText("System")).toBeTruthy();
    expect(getByText("Light")).toBeTruthy();
    expect(getByText("Dark")).toBeTruthy();
  });

  it("requests the tapped mode", async () => {
    const { getByText } = await render(<ThemeSwitcher />);

    await fireEvent.press(getByText("Dark"));

    expect(mockSetMode).toHaveBeenCalledWith("dark");
  });
});
