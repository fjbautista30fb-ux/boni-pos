import * as React from "react";

/** Data-URL preview of a picked file; null until it has loaded. */
export function useFilePreview(file: File | null): string | null {
  const [loaded, setLoaded] = React.useState<{ file: File; url: string } | null>(
    null,
  );

  React.useEffect(() => {
    if (!file) return;

    let cancelled = false;
    const reader = new FileReader();
    reader.onload = () => {
      if (!cancelled && typeof reader.result === "string") {
        setLoaded({ file, url: reader.result });
      }
    };
    reader.readAsDataURL(file);

    return () => {
      cancelled = true;
    };
  }, [file]);

  return file && loaded?.file === file ? loaded.url : null;
}
