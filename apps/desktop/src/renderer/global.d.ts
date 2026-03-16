import type { DesktopBridge } from "@essaysaver/contracts";

declare global {
  interface Window {
    desktopBridge: DesktopBridge;
  }
}

export {};
