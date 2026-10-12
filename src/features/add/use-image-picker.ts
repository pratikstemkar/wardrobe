import * as ImagePicker from "expo-image-picker";
import { useCallback, useState } from "react";

/**
 * Thin wrapper around expo-image-picker that requests permission just-in-time
 * and reports failures as a message instead of throwing into the screen.
 */
export interface ImagePickerController {
  picking: boolean;
  error: string | null;
  clearError: () => void;
  pickFromCamera: () => Promise<string | null>;
  pickFromLibrary: () => Promise<string | null>;
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: true,
  quality: 1,
};

export function useImagePicker(): ImagePickerController {
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (task: () => Promise<string | null>): Promise<string | null> => {
      setError(null);
      setPicking(true);
      try {
        return await task();
      } catch {
        setError("Something went wrong while opening your photos.");
        return null;
      } finally {
        setPicking(false);
      }
    },
    [],
  );

  const pickFromCamera = useCallback(
    () =>
      run(async () => {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError("Camera access is needed to photograph an item.");
          return null;
        }
        const result = await ImagePicker.launchCameraAsync(PICKER_OPTIONS);
        return result.canceled ? null : (result.assets[0]?.uri ?? null);
      }),
    [run],
  );

  const pickFromLibrary = useCallback(
    () =>
      run(async () => {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setError("Photo library access is needed to choose an image.");
          return null;
        }
        const result = await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
        return result.canceled ? null : (result.assets[0]?.uri ?? null);
      }),
    [run],
  );

  return {
    picking,
    error,
    clearError: useCallback(() => setError(null), []),
    pickFromCamera,
    pickFromLibrary,
  };
}
