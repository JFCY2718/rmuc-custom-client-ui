import { useEffect, useState } from "react";
import {
  generatePreviewFrame,
  type PreviewFrame,
} from "./mockPreviewData";

export function useMockPreviewFrame(): PreviewFrame {
  const [frame, setFrame] = useState(() => generatePreviewFrame());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFrame(generatePreviewFrame());
    }, 120);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return frame;
}
