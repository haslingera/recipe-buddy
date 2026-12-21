// The few parts of Chrome's extension API the extension uses (docs/features/browser-extension.md), so it needs no
// type package. Everything here is as https://developer.chrome.com/docs/extensions/reference/api describes it.
declare namespace chrome {
  type Tab = { id?: number; url?: string; active?: boolean; windowId?: number };
  type Permissions = { origins?: string[]; permissions?: string[] };
  type Event<Listener> = { addListener: (listener: Listener) => void };

  const tabs: {
    query: (query: { active?: boolean; currentWindow?: boolean }) => Promise<Tab[]>;
    create: (options: { url: string; index?: number }) => Promise<Tab>;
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
  };
  const i18n: { getUILanguage: () => string; getMessage: (name: string) => string };
  const contextMenus: {
    create: (entry: { id: string; title: string; contexts: string[]; visible: boolean }) => void;
    update: (id: string, change: { visible: boolean }) => Promise<void>;
    removeAll: (done: () => void) => void;
    onClicked: Event<(info: { menuItemId: string | number }) => void>;
  };
  const runtime: {
    onInstalled: Event<() => void>;
    onMessageExternal: Event<(message: unknown, sender: unknown, reply: (answer: unknown) => void) => void>;
  };
}
