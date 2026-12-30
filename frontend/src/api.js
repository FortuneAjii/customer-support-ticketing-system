const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export async function api(path, method = "GET", data) {
  const token = localStorage.getItem("token");
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", Authorization: token || "" },
    body: data && JSON.stringify(data),
  });
  if (res.status === 401 && token) {
    localStorage.clear();
    location.reload();
  }
  return res;
}