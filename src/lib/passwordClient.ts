async function parseError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    return body.detail || `HTTP ${response.status}`;
  } catch {
    return `HTTP ${response.status}`;
  }
}

async function postJson(path: string, payload: object): Promise<string> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(await parseError(response));
  }
  try {
    const body = (await response.json()) as { detail?: string };
    return body.detail || "Success";
  } catch {
    return "Success";
  }
}

export async function requestForgotPassword(email: string): Promise<string> {
  return postJson("/api/auth/forgot-password", { email });
}

export async function submitResetPassword(token: string, newPassword: string): Promise<string> {
  return postJson("/api/auth/reset-password", {
    token,
    new_password: newPassword,
  });
}
