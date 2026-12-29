/** Lightweight reactive store backed by localStorage. */
import { useEffect, useState } from "react";

const listeners = new Set();
const notify = () => listeners.forEach((l) => l());

function read(k, fb) {
  if (typeof window === "undefined") return fb;
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fb;
  } catch {
    return fb;
  }
}
function write(k, v) {
  localStorage.setItem(k, JSON.stringify(v));
  notify();
}

const K = {
  chats: "pp.chats",
  bookmarks: "pp.bookmarks",
  feedback: "pp.feedback",
  alerts: "pp.alerts",
  customDocs: "pp.customDocs",
  pinnedUsers: "pp.pinnedUsers",
  deletedUsers: "pp.deletedUsers",
};

export const store = {
  getChats: () => read(K.chats, []),
  setChats: (v) => write(K.chats, v),
  getBookmarks: () => read(K.bookmarks, []),
  setBookmarks: (v) => write(K.bookmarks, v),
  getFeedback: () => read(K.feedback, []),
  setFeedback: (v) => write(K.feedback, v),
  getAlerts: () => read(K.alerts, []),
  setAlerts: (v) => write(K.alerts, v),
  getCustomDocs: () => read(K.customDocs, []),
  setCustomDocs: (v) => write(K.customDocs, v),
  getPinnedUsers: () => read(K.pinnedUsers, []),
  setPinnedUsers: (v) => write(K.pinnedUsers, v),
  getDeletedUsers: () => read(K.deletedUsers, []),
  setDeletedUsers: (v) => write(K.deletedUsers, v),
};

export function useStore(selector) {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((x) => x + 1);
    listeners.add(l);
    const onStorage = () => l();
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return selector();
}
