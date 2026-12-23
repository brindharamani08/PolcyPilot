const GATEWAY_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8090";
const API_BASE_URL = `${GATEWAY_URL}/api/v1`;


async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;
  const headers = { ...options.headers };

  // 1. Get authentication token from localStorage
  const sessionStr = localStorage.getItem("pp.session");
  if (sessionStr) {
    try {
      const session = JSON.parse(sessionStr);
      if (session && session.token) {
        headers["Authorization"] = `Bearer ${session.token}`;
      }
    } catch (e) {
      console.error("Failed to parse session for authorization token", e);
    }
  }

  // 2. Set content type if it is not multipart form upload
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (response.status === 204) {
    return null;
  }

  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch (e) {
    data = { message: text || "Request failed" };
  }

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem("pp.session");
      if (typeof window !== "undefined" && window.location.pathname !== "/login" && window.location.pathname !== "/") {
        window.location.href = "/login";
      }
    }
    const err = new Error(data.message || data.error || "Network response was not ok");
    err.status = response.status;
    throw err;
  }

  // Handle standard ApiResponse wrap: { success: true, data: ... }
  return data.hasOwnProperty("success") ? data.data : data;
}

export const api = {
  auth: {
    register: (name, email, password) =>
      request("/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password, termsAccepted: true }),
      }),

    verifyEmail: (email, code) =>
      request("/auth/verify-email", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      }),

    login: (email, password) =>
      request("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),

    loginWithGoogle: (credential) =>
      request("/auth/google", {
        method: "POST",
        body: JSON.stringify({ credential }),
      }),

    verifyLoginOtp: (email, code) =>
      request("/auth/login/verify", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      }),

    resendOtp: (email) =>
      request("/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),

    forgotPassword: (email) =>
      request("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),

    resetPassword: (email, code, password) =>
      request("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, code, password }),
      }),

    logout: (refreshToken) =>
      request("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      }),

    refresh: (refreshToken) =>
      request("/auth/refresh", {
        method: "POST",
        body: JSON.stringify({ refreshToken }),
      }),
  },

  profile: {
    me: () => request("/profile"),
    
    update: (name, designation, avatarUrl, phone) =>
      request("/profile", {
        method: "PUT",
        body: JSON.stringify({ name, designation, avatarUrl, phone }),
      }),

    uploadAvatar: (file) => {
      const fd = new FormData();
      fd.append("file", file);
      return request("/profile/avatar", {
        method: "POST",
        body: fd,
      });
    },

    password: (currentPassword, newPassword) =>
      request("/profile/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      }),

    settings: () => request("/profile/settings"),

    updateSettings: (settings) =>
      request("/profile/settings", {
        method: "PUT",
        body: JSON.stringify(settings),
      }),

    submitFeedback: (rating, message, category = "General") =>
      request("/profile/feedback", {
        method: "POST",
        body: JSON.stringify({ rating, message, category }),
      }),
  },

  admin: {
    users: (q = "", page = 0, size = 100) =>
      request(`/admin/users?q=${encodeURIComponent(q)}&page=${page}&size=${size}`),

    disableUser: (id) =>
      request(`/admin/users/${id}`, {
        method: "DELETE",
      }),

    dashboard: () => request("/admin/dashboard"),

    feedback: () => request("/admin/feedback"),
  },

  chats: {
    list: (page = 0, size = 100) =>
      request(`/conversations?page=${page}&size=${size}`),

    create: (title) =>
      request("/conversations", {
        method: "POST",
        body: JSON.stringify({ title }),
      }),

    get: (id) => request(`/conversations/${id}`),

    rename: (id, title) =>
      request(`/conversations/${id}/title`, {
        method: "PATCH",
        body: JSON.stringify({ title }),
      }),

    pin: (id, pinned) =>
      request(`/conversations/${id}/pin`, {
        method: "PATCH",
        body: JSON.stringify({ pinned }),
      }),

    delete: (id) =>
      request(`/conversations/${id}`, {
        method: "DELETE",
      }),

    addMessage: (id, content, imageUrl = null) =>
      request(`/conversations/${id}/messages`, {
        method: "POST",
        body: JSON.stringify({ content, imageUrl }),
      }),

    shareMessage: (cid, mid) =>
      request(`/conversations/${cid}/messages/${mid}/share`, {
        method: "POST",
      }),
  },

  documents: {
    search: (q = "", repository = "", category = "", page = 0, size = 20, sort = "", year = "", type = "") => {
      let params = `page=${page}&size=${size}`;
      if (q) params += `&q=${encodeURIComponent(q)}`;
      if (repository) params += `&repository=${encodeURIComponent(repository)}`;
      if (category) params += `&category=${encodeURIComponent(category)}`;
      if (sort) params += `&sort=${encodeURIComponent(sort)}`;
      if (year) params += `&year=${encodeURIComponent(year)}`;
      if (type) params += `&type=${encodeURIComponent(type)}`;
      return request(`/documents?${params}`);
    },

    get: (id) => request(`/documents/${id}`),

    scrape: (sourceUrl) =>
      request("/documents/scrape", {
        method: "POST",
        body: JSON.stringify({ sourceUrl }),
      }),

    downloadUrl: (id) => `${API_BASE_URL}/documents/${id}/download`,

    download: async (id) => {
      const url = `${API_BASE_URL}/documents/${id}/download`;
      const headers = {};
      const sessionStr = localStorage.getItem("pp.session");
      if (sessionStr) {
        try {
          const session = JSON.parse(sessionStr);
          if (session && session.token) {
            headers["Authorization"] = `Bearer ${session.token}`;
          }
        } catch (e) {}
      }
      const response = await fetch(url, { headers });
      if (!response.ok) {
        throw new Error("Failed to download document");
      }
      const disposition = response.headers.get("Content-Disposition");
      let filename = "document.pdf";
      if (disposition && disposition.includes("filename=")) {
        const matches = /filename="([^"]+)"/.exec(disposition);
        if (matches && matches[1]) {
          filename = matches[1];
        }
      }
      const blob = await response.blob();
      return { blob, filename };
    },

    upload: (file, metadata) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("metadata", JSON.stringify(metadata));
      return request("/documents", {
        method: "POST",
        body: fd,
      });
    },

    bulkUpload: (zipFile) => {
      const fd = new FormData();
      fd.append("file", zipFile);
      return request("/documents/bulk", {
        method: "POST",
        body: fd,
      });
    },

    update: (id, record) =>
      request(`/documents/${id}`, {
        method: "PUT",
        body: JSON.stringify(record),
      }),

    updateMetadata: (id, record) =>
      request(`/documents/${id}/metadata`, {
        method: "PUT",
        body: JSON.stringify(record),
      }),

    delete: (id) =>
      request(`/documents/${id}`, {
        method: "DELETE",
      }),

    getSources: () => request("/documents/sources"),
    toggleSource: (id, enabled) =>
      request(`/documents/sources/${id}/toggle?enabled=${enabled}`, {
        method: "PUT",
      }),
    triggerBulkScrape: (id) =>
      request(`/documents/sources/${id}/scrape`, {
        method: "POST",
      }),
    cancelScrape: (id) =>
      request(`/documents/sources/${id}/cancel`, {
        method: "POST",
      }),
    resumeScrape: (id) =>
      request(`/documents/sources/${id}/resume`, {
        method: "POST",
      }),
    getScrapeProgress: (id) => request(`/documents/sources/${id}/progress`),
    getScrapeStatistics: () => request("/documents/scrape/statistics"),
    analyzeWorkflow: (id, force = false) =>
      request(`/documents/${id}/analyze-workflow?force=${force}`, {
        method: "POST",
      }),
    bulkAnalyzeWorkflows: () =>
      request("/documents/bulk-analyze-workflows", {
        method: "POST",
      }),

    getBookmarks: () => request("/documents/bookmarks"),
    addBookmark: (docId) =>
      request(`/documents/bookmarks/${docId}`, {
        method: "POST",
      }),
    deleteBookmark: (docId) =>
      request(`/documents/bookmarks/${docId}`, {
        method: "DELETE",
      }),
  },
};
