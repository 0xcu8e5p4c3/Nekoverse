/// <reference types="vite/client" />
interface TelegramWebApp {
  initData: string;
  initDataUnsafe?: {
    user?: { id: number; first_name?: string; username?: string };
    start_param?: string;
  };
  ready(): void;
  expand(): void;
  close(): void;
  BackButton?: { show(): void; hide(): void; onClick(fn: () => void): void; offClick(fn: () => void): void };
  setHeaderColor?(color: string): void;
  setBackgroundColor?(color: string): void;
}
interface Window {
  Telegram?: { WebApp: TelegramWebApp };
}
