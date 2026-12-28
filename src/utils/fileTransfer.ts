export function downloadJsonFile(filename: string, data: unknown) {
  const text = JSON.stringify(data, null, 2);
  const blob = new Blob([text], {
    type: "application/json;charset=utf-8",
  });

  downloadBlob(filename, blob);
}

export function downloadBlob(filename: string, blob: Blob, lifetime = 1000) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, lifetime);
}

export function readTextFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(String(reader.result ?? ""));
    };

    reader.onerror = () => {
      reject(reader.error ?? new Error("读取文件失败"));
    };

    reader.readAsText(file);
  });
}

export function makeExportFilename(prefix: string) {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");

  const stamp = [
    now.getFullYear(),
    pad(now.getMonth() + 1),
    pad(now.getDate()),
    "-",
    pad(now.getHours()),
    pad(now.getMinutes()),
    pad(now.getSeconds()),
  ].join("");

  return `${prefix}-${stamp}.json`;
}
