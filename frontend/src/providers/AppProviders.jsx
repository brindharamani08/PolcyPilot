import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { store } from "@/data/appStore";

const ThemeContext = createContext(null);
export const useTheme = () => useContext(ThemeContext);

function applyTheme(t) {
  const root = document.documentElement;
  const resolved =
    t === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : t;
  root.classList.toggle("dark", resolved === "dark");
  return resolved;
}

const LanguageContext = createContext(null);
export const useLang = () => useContext(LanguageContext);

/* ---------------- Auth ---------------- */
const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const ADMIN_EMAILS = (import.meta.env.VITE_ADMIN_EMAILS || "")
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const LS = {
  theme: "pp.theme",
  lang: "pp.lang",
  users: "pp.users",
  passwords: "pp.passwords",
  session: "pp.session",
  lastLogins: "pp.lastLogins",
};

function readLS(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

const GATEWAY_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8090";

function resolveAvatarUrl(avatarPath) {
  if (!avatarPath) return null;
  if (avatarPath.startsWith("http://") || avatarPath.startsWith("https://") || avatarPath.startsWith("data:")) {
    return avatarPath;
  }
  return `${GATEWAY_URL}${avatarPath}`;
}

export function AppProviders({ children }) {
  /* Theme */
  const [theme, setThemeState] = useState("system");
  const [resolved, setResolved] = useState("light");
  useEffect(() => {
    const stored = localStorage.getItem(LS.theme) ?? "system";
    setThemeState(stored);
    setResolved(applyTheme(stored));
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (localStorage.getItem(LS.theme) === "system")
        setResolved(applyTheme("system"));
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  const setTheme = (t) => {
    localStorage.setItem(LS.theme, t);
    setThemeState(t);
    setResolved(applyTheme(t));
  };

  /* Language */
  const { t, i18n } = useTranslation();
  const [lang, setLangState] = useState(i18n.language || "en");
  useEffect(() => {
    const v = localStorage.getItem(LS.lang);
    if (v) {
      setLangState(v);
      i18n.changeLanguage(v);
    }
  }, []);
  const setLang = (l) => {
    localStorage.setItem(LS.lang, l);
    setLangState(l);
    i18n.changeLanguage(l);
  };

  /* Auth */
  const [allUsersRaw, setAllUsersRaw] = useState(() => readLS(LS.users, []));
  const [user, setUser] = useState(() => readLS(LS.session, null));
  const [lastLogins, setLastLogins] = useState(() => readLS(LS.lastLogins, []));
  const [pinnedUsers, setPinnedUsersState] = useState(() => readLS("pp.pinnedUsers", []));
  const [deletedUsers, setDeletedUsersState] = useState(() => readLS("pp.deletedUsers", []));

  useEffect(() => {
    const cachedUser = readLS(LS.session, null);
    if (cachedUser) {
      api.profile.me()
        .then((fresh) => {
          if (!fresh) return;
          const updated = {
            ...cachedUser,
            name: fresh.name || cachedUser.name,
            avatar: resolveAvatarUrl(fresh.avatar) || resolveAvatarUrl(cachedUser.avatar),
            department: fresh.department || cachedUser.department,
            designation: fresh.designation || cachedUser.designation,
            phone: fresh.phone || cachedUser.phone,
            institution: fresh.institution || cachedUser.institution,
            role: (fresh.roles && fresh.roles.includes("ADMIN")) ? "admin" : "user",
          };
          persistSession(updated);
        })
        .catch((err) => {
          console.warn("Profile sync failed on load:", err);
          if (err.status === 401 || err.status === 403) {
            persistSession(null);
          }
        });

      // Sync bookmarks from backend database to local storage
      api.documents.getBookmarks()
        .then((bookmarksList) => {
          const mapped = bookmarksList.map((d) => ({
            userId: cachedUser.id,
            docId: d.id,
            at: d.createdAt || new Date().toISOString(),
          }));
          store.setBookmarks(mapped);
        })
        .catch((err) => console.warn("Failed to sync bookmarks on load:", err));
    }
  }, []);

  const users = useMemo(
    () =>
      allUsersRaw
        .filter((u) => !deletedUsers.includes(u.id))
        .sort(
          (a, b) =>
            Number(pinnedUsers.includes(b.id)) -
            Number(pinnedUsers.includes(a.id)),
        ),
    [allUsersRaw, deletedUsers, pinnedUsers],
  );

  const persistUsers = (u) => {
    setAllUsersRaw(u);
    localStorage.setItem(LS.users, JSON.stringify(u));
  };
  const persistSession = (u) => {
    setUser(u);
    if (u) {
      localStorage.setItem(LS.session, JSON.stringify(u));
      api.documents.getBookmarks()
        .then((bookmarksList) => {
          const mapped = bookmarksList.map((d) => ({
            userId: u.id,
            docId: d.id,
            at: d.createdAt || new Date().toISOString(),
          }));
          store.setBookmarks(mapped);
        })
        .catch((err) => console.warn("Failed to sync bookmarks in session update:", err));
    } else {
      localStorage.removeItem(LS.session);
    }
  };
  const getPasswords = () => readLS(LS.passwords, {});
  const savePasswords = (p) =>
    localStorage.setItem(LS.passwords, JSON.stringify(p));

  const emailExists = (email) => {
    const e = email.toLowerCase().trim();
    return (
      ADMIN_EMAILS.includes(e) ||
      allUsersRaw.some((u) => u.email.toLowerCase() === e)
    );
  };

  const recordLogin = (u) => {
    const entry = {
      userId: u.id,
      name: u.name,
      email: u.email,
      at: new Date().toISOString(),
    };
    const next = [entry, ...lastLogins].slice(0, 20);
    setLastLogins(next);
    localStorage.setItem(LS.lastLogins, JSON.stringify(next));
  };

  const login = async (email, password) => {
    try {
      const res = await api.auth.login(email, password);
      return { ok: true, requiresOtp: res.requiresOtp, email: res.email };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const loginWithGoogle = async (credential) => {
    try {
      const tokens = await api.auth.loginWithGoogle(credential);
      const mappedUser = {
        id: tokens?.user?.id,
        name: tokens?.user?.name,
        email: tokens?.user?.email,
        role: (tokens?.user?.roles && tokens.user.roles.includes("ADMIN")) ? "admin" : "user",
        token: tokens?.accessToken,
        refreshToken: tokens?.refreshToken,
        avatar: resolveAvatarUrl(tokens?.user?.avatar),
        department: tokens?.user?.department,
        designation: tokens?.user?.designation,
        phone: tokens?.user?.phone,
        institution: tokens?.user?.institution,
      };
      persistSession(mappedUser);
      return { ok: true, user: mappedUser };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const register = async ({ name, email, password }) => {
    try {
      await api.auth.register(name, email, password);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const verifyLogin = async (email, code) => {
    try {
      const tokens = await api.auth.verifyLoginOtp(email, code);
      const mappedUser = {
        id: tokens?.user?.id,
        name: tokens?.user?.name,
        email: tokens?.user?.email,
        role: (tokens?.user?.roles && tokens.user.roles.includes("ADMIN")) ? "admin" : "user",
        token: tokens?.accessToken,
        refreshToken: tokens?.refreshToken,
        avatar: resolveAvatarUrl(tokens?.user?.avatar),
        department: tokens?.user?.department,
        designation: tokens?.user?.designation,
        phone: tokens?.user?.phone,
        institution: tokens?.user?.institution,
      };
      persistSession(mappedUser);
      return { ok: true, user: mappedUser };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const resendOtp = async (email) => {
    try {
      await api.auth.resendOtp(email);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const logout = async () => {
    if (user && user.refreshToken) {
      try {
        await api.auth.logout(user.refreshToken);
      } catch (e) {
        console.error("Logout request failed", e);
      }
    }
    persistSession(null);
  };

  const updateProfile = async (patch) => {
    if (!user) return;
    try {
      const updatedUserView = await api.profile.update(
        patch.name ?? user.name,
        patch.bio ?? user.designation,
        patch.avatarUrl ?? user.avatar,
        patch.phone ?? user.phone
      );
      const updated = {
        ...user,
        name: updatedUserView.name,
        avatar: resolveAvatarUrl(updatedUserView.avatar),
        designation: updatedUserView.designation,
        phone: updatedUserView.phone,
      };
      persistSession(updated);
      toast.success("Profile updated successfully");
    } catch (err) {
      toast.error(err.message || "Failed to update profile");
    }
  };

  const uploadAvatar = async (file) => {
    if (!user) return { ok: false, error: "Not logged in" };
    try {
      const updatedUserView = await api.profile.uploadAvatar(file);
      const updated = {
        ...user,
        avatar: resolveAvatarUrl(updatedUserView.avatar),
      };
      persistSession(updated);
      return { ok: true, user: updated };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const changePassword = async (oldP, newP) => {
    try {
      await api.profile.password(oldP, newP);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };


  const setPasswordByEmail = (email, newP) => {
    const e = email.toLowerCase().trim();
    if (!allUsersRaw.some((u) => u.email.toLowerCase() === e)) return false;
    const pws = getPasswords();
    pws[e] = newP;
    savePasswords(pws);
    return true;
  };

  const toggleUserPin = (id) => {
    const next = pinnedUsers.includes(id)
      ? pinnedUsers.filter((x) => x !== id)
      : [...pinnedUsers, id];
    setPinnedUsersState(next);
    localStorage.setItem("pp.pinnedUsers", JSON.stringify(next));
  };
  const deleteUser = (id) => {
    const next = [...deletedUsers, id];
    setDeletedUsersState(next);
    localStorage.setItem("pp.deletedUsers", JSON.stringify(next));
  };

  const themeValue = { theme, setTheme, resolved };
  const langValue = { lang, setLang, t };
  const authValue = {
    user,
    users,
    allUsersRaw,
    login,
    loginWithGoogle,
    register,
    verifyLogin,
    resendOtp,
    logout,
    updateProfile,
    uploadAvatar,
    changePassword,
    setPasswordByEmail,
    emailExists,
    recordLogin,
    lastLogins,
    pinnedUsers,
    toggleUserPin,
    deleteUser,
  };

  return (
    <ThemeContext.Provider value={themeValue}>
      <LanguageContext.Provider value={langValue}>
        <AuthContext.Provider value={authValue}>
          {children}
        </AuthContext.Provider>
      </LanguageContext.Provider>
    </ThemeContext.Provider>
  );
}
