// All talking to the FastAPI backend happens here.
const API_URL = "http://127.0.0.1:8000/api/v1";

// Send a request. Adds the login token, turns errors into messages.
export async function apiFetch(path, { method = "GET", json, form } = {}) {
  const headers = {};
  const token = localStorage.getItem("token");
  if (token) headers.Authorization = `Bearer ${token}`;

  let body;
  if (json) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(json);
  } else if (form) {
    body = new URLSearchParams(form); // the login endpoint wants a form
  }

  const response = await fetch(API_URL + path, { method, headers, body });

  if (response.status === 401 && path !== "/auth/login") {
    logout(); // the token expired: back to the login page
    window.location.reload();
  }
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(errorMessage(data));
  return data;
}

// FastAPI errors: a text (404, 409...) or a list of bad fields (422)
function errorMessage(data) {
  if (typeof data?.detail === "string") return data.detail;
  if (Array.isArray(data?.detail)) {
    return data.detail.map((e) => `${e.loc.at(-1)}: ${e.msg}`).join(" · ");
  }
  return "Something went wrong";
}

export async function login(username, password) {
  const data = await apiFetch("/auth/login", {
    method: "POST",
    form: { username, password },
  });
  localStorage.setItem("token", data.access_token);
}

export function logout() {
  localStorage.removeItem("token");
}