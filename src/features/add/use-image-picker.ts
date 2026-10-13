import * as ImagePicker from "expo-image-picker";
import { useCallback, useState } from "react";

/** A picked image plus its intrinsic size (needed by the editor). */
export interface PickedImage {
  uri: string;
  width: number;
  height: number;
}

/**
 * Thin wrapper around expo-image-picker that requests permission just-in-time
 * and reports failures as a message instead of throwing into the screen.
 *
 * Cropping happens in our own editor (see docs/IMAGE_EDITOR.md), so the native
 * edit UI is disabled here.
 */
export interface ImagePickerController {
  picking: boolean;
  error: string | null;
  clearError: () => void;
  pickFromCamera: () => Promise<PickedImage | null>;
  pickFromLibrary: () => Promise<PickedImage | null>;
}

const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: false,
  quality: 1,
};

function toPickedImage(asset: ImagePicker.ImagePickerAsset): PickedImage {
  return { uri: asset.uri, width: asset.width, height: asset.height };
}

export function useImagePicker(): ImagePickerController {
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (task: () => Promise<PickedImage | null>): Promise<PickedImage | null> => {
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
        if (result.canceled) return null;
        const asset = result.assets[0];
        return asset ? toPickedImage(asset) : null;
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
        if (result.canceled) return null;
        const asset = result.assets[0];
        return asset ? toPickedImage(asset) : null;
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
