// The few parts of Chrome's extension API the extension uses (docs/features/browser-extension.md), so it needs no
// type package. Everything here is as https://developer.chrome.com/docs/extensions/reference/api describes it.
declare namespace chrome {
  type Tab = { id?: number; url?: string; active?: boolean; windowId?: number };
  type Permissions = { origins?: string[]; permissions?: string[] };
  type Event<Listener> = { addListener: (listener: Listener) => void };

  const tabs: {
    query: (query: { active?: boolean; currentWindow?: boolean }) => Promise<Tab[]>;
    create: (options: { url: string; index?: number; active?: boolean }) => Promise<Tab>;
    remove: (tabId: number) => Promise<void>;
    onRemoved: Event<(tabId: number) => void>;
    onUpdated: Event<(tabId: number, change: { status?: string; url?: string }, tab: Tab) => void>;
  };
  const scripting: {
    executeScript: <Result>(options: { target: { tabId: number }; func: () => Result }) => Promise<{ result?: Result }[]>;
  };
  const permissions: {
    contains: (permissions: Permissions) => Promise<boolean>;
    request: (permissions: Permissions) => Promise<boolean>;
    remove: (permissions: Permissions) => Promise<boolean>;
    onAdded: Event<() => void>;
    onRemoved: Event<() => void>;
  };
  const action: {
    setIcon: (options: { tabId?: number; path: Record<string, string> }) => Promise<void>;
    setBadgeText: (options: { text: string }) => Promise<void>;
    setBadgeBackgroundColor: (options: { color: string }) => Promise<void>;
    setBadgeTextColor: (options: { color: string }) => Promise<void>;
  };
  const i18n: { getUILanguage: () => string; getMessage: (name: string) => string };
  const contextMenus: {
    create: (entry: { id: string; title: string; contexts: string[]; visible: boolean }) => void;
    update: (id: string, change: { visible: boolean }) => Promise<void>;
    removeAll: (done: () => void) => void;
    onClicked: Event<(info: { menuItemId: string | number }) => void>;
  };
  const storage: {
    /** In memory, until the browser is closed. */
    session: {
      get: (keys: string | null) => Promise<Record<string, unknown>>;
      set: (items: Record<string, unknown>) => Promise<void>;
      remove: (key: string) => Promise<void>;
      onChanged: Event<(changes: Record<string, { newValue?: unknown }>) => void>;
    };
  };
  const alarms: {
    create: (name: string, options: { delayInMinutes: number }) => Promise<void>;
    clear: (name: string) => Promise<boolean>;
    onAlarm: Event<(alarm: { name: string }) => void>;
  };
  const runtime: {
    id: string;
    sendMessage: (message: unknown) => Promise<unknown>;
    onMessage: Event<(message: unknown, sender: unknown, reply: (answer: unknown) => void) => boolean | void>;
    onInstalled: Event<() => void>;
    onMessageExternal: Event<(message: unknown, sender: { tab?: Tab }, reply: (answer: unknown) => void) => boolean | void>;
  };
}
