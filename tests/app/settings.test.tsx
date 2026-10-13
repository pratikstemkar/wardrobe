import { fireEvent, render } from "@testing-library/react-native";

import SettingsScreen from "@/app/settings";

const mockExport = {
  mutateAsync: jest.fn().mockResolvedValue({ manifest: { counts: { items: 2 } } }),
  isPending: false,
};
const mockRestore = { mutateAsync: jest.fn().mockResolvedValue(null), isPending: false };
const mockDelete = { mutateAsync: jest.fn().mockResolvedValue(undefined), isPending: false };

jest.mock("expo-router", () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

jest.mock("react-native-safe-area-context", () =>
  require("./helpers/safe-area-mock").safeAreaMock,
);

jest.mock("@/theme", () => ({
  useTheme: () => ({
    paletteId: "warm",
    appearance: "light",
    colors: {
      background: "#FAF7F2",
      foreground: "#1C1917",
      card: "#FFFFFF",
      muted: "#F3EFE8",
      mutedForeground: "#6B6660",
      border: "#E5DFD5",
      primary: "#B98420",
      primaryForeground: "#FFFFFF",
      destructive: "#C2482F",
      success: "#4E7A3D",
    },
    vars: {},
    setPaletteId: jest.fn(),
  }),
}));

jest.mock("@/lib/app-version", () => ({ appVersionLabel: () => "v1.0.0" }));

jest.mock("@/features/settings/use-backup", () => ({
  useBackupMeta: () => ({ data: { lastExportAt: null } }),
  useBackupExport: () => mockExport,
  useRestoreBackup: () => mockRestore,
}));

jest.mock("@/features/settings/use-delete-all", () => ({
  useDeleteAllData: () => mockDelete,
}));

describe("SettingsScreen", () => {
  beforeEach(() => {
    mockExport.mutateAsync.mockClear();
    mockRestore.mutateAsync.mockClear();
    mockDelete.mutateAsync.mockClear();
  });

  it("renders the sections", async () => {
    const { getByText } = await render(<SettingsScreen />);

    expect(getByText("Theme")).toBeTruthy();
    expect(getByText("Backup & restore")).toBeTruthy();
    expect(getByText("Delete all data")).toBeTruthy();
    expect(getByText("Last export: Never")).toBeTruthy();
  });

  it("offers the colour schemes", async () => {
    const { getByLabelText } = await render(<SettingsScreen />);

    expect(getByLabelText("Mocha")).toBeTruthy();
    expect(getByLabelText("Nord")).toBeTruthy();
  });

  it("exports a backup", async () => {
    const { getByText } = await render(<SettingsScreen />);

    await fireEvent.press(getByText("Export backup"));

    expect(mockExport.mutateAsync).toHaveBeenCalled();
  });

  it("requires two confirmations before deleting all data", async () => {
    const { getByText } = await render(<SettingsScreen />);

    await fireEvent.press(getByText("Delete all data"));
    expect(getByText("Delete all data?")).toBeTruthy();
    expect(mockDelete.mutateAsync).not.toHaveBeenCalled();

    await fireEvent.press(getByText("Continue"));
    expect(getByText("Are you absolutely sure?")).toBeTruthy();
    expect(mockDelete.mutateAsync).not.toHaveBeenCalled();

    await fireEvent.press(getByText("Delete everything"));
    expect(mockDelete.mutateAsync).toHaveBeenCalledTimes(1);
  });
});
