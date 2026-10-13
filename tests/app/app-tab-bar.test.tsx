import { fireEvent, render } from "@testing-library/react-native";

import { AppTabBar } from "@/ui/app-tab-bar";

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

type TabBarProps = React.ComponentProps<typeof AppTabBar>;

function makeProps(overrides: Partial<TabBarProps> = {}): TabBarProps {
  const routes = [
    { key: "index-key", name: "index" },
    { key: "wardrobe-key", name: "wardrobe" },
    { key: "add-key", name: "add" },
    { key: "history-key", name: "history" },
    { key: "profile-key", name: "profile" },
  ];

  const descriptors = Object.fromEntries(
    routes.map((route) => [
      route.key,
      {
        options: {
          title: route.name.charAt(0).toUpperCase() + route.name.slice(1),
          tabBarIcon: () => null,
        },
      },
    ]),
  );

  return {
    state: { index: 0, routes },
    descriptors,
    navigation: {
      emit: jest.fn(() => ({ defaultPrevented: false })),
      navigate: jest.fn(),
    },
    insets: { top: 0, bottom: 24, left: 0, right: 0 },
    ...overrides,
  } as unknown as TabBarProps;
}

describe("AppTabBar", () => {
  it("renders a labelled item for each route plus the add action", async () => {
    const { getByText, getByLabelText } = await render(<AppTabBar {...makeProps()} />);

    expect(getByText("Index")).toBeTruthy();
    expect(getByText("Wardrobe")).toBeTruthy();
    expect(getByText("History")).toBeTruthy();
    expect(getByText("Profile")).toBeTruthy();
    // The add route renders as a raised action, not a labelled item.
    expect(getByLabelText("Add clothing")).toBeTruthy();
  });

  it("marks the focused tab as selected", async () => {
    const { getByLabelText } = await render(<AppTabBar {...makeProps()} />);

    expect(getByLabelText("Index").props.accessibilityState).toMatchObject({ selected: true });
    expect(getByLabelText("Wardrobe").props.accessibilityState).toMatchObject({ selected: false });
  });

  it("navigates when an unfocused tab is pressed", async () => {
    const props = makeProps();
    const { getByLabelText } = await render(<AppTabBar {...props} />);

    await fireEvent.press(getByLabelText("Wardrobe"));

    expect(props.navigation.emit).toHaveBeenCalledWith({
      type: "tabPress",
      target: "wardrobe-key",
      canPreventDefault: true,
    });
    expect(props.navigation.navigate).toHaveBeenCalledWith("wardrobe", undefined);
  });

  it("does not navigate when the focused tab is pressed", async () => {
    const props = makeProps();
    const { getByLabelText } = await render(<AppTabBar {...props} />);

    await fireEvent.press(getByLabelText("Index"));

    expect(props.navigation.navigate).not.toHaveBeenCalled();
  });

  it("navigates to the add route from the raised action", async () => {
    const props = makeProps();
    const { getByLabelText } = await render(<AppTabBar {...props} />);

    await fireEvent.press(getByLabelText("Add clothing"));

    expect(props.navigation.navigate).toHaveBeenCalledWith("add", undefined);
  });
});
