import { shallowRef } from "vue";
import { apiUrl } from "../api/config";

interface LoginResponse {
  userId: number;
  username: string;
  roles: string[];
  accessToken: string;
  refreshToken: string;
}

export const session = shallowRef<LoginResponse | null>(null);

export function homeForRoles(roles: string[]): string | null {
  if (roles.includes("HR_ADMIN")) return "/hr-admin";
  if (roles.includes("EMPLOYEE")) return "/employee";
  return null;
}

export async function login(username: string, password: string): Promise<string> {
  const response = await fetch(apiUrl('/auth/login'), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userName: username, password }),
  });

  if (response.status === 401) {
    throw new Error("Invalid username or password.");
  }

  if (response.status === 429) {
    const retryAfter = response.headers.get("Retry-After");
    throw new Error(
      retryAfter
        ? `Too many attempts. Try again in ${retryAfter} seconds.`
        : "Too many attempts. Try again shortly.",
    );
  }

  if (!response.ok) {
    throw new Error("Unable to sign in. Try again.");
  }

  const result: LoginResponse = await response.json();
  const home = homeForRoles(result.roles);

  if (!home) {
    throw new Error("Your account does not have access to this application.");
  }

  session.value = result;
  return home;
}
