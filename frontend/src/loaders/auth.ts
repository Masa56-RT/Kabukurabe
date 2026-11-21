import { redirect } from "react-router";
import { authenticatedAPI } from "../lib/api";

export async function requireLogin() {
  const { data, response } = await authenticatedAPI.GET("/api/v1/me");

  if (response.status === 401) {
    throw redirect("/login?reason=login_required");
  }

  if (data === undefined) {
    throw new Error("ログイン状態を確認できませんでした。");
  }

  return data;
}

export async function requireAdmin() {
  const user = await requireLogin();

  if (user.role !== "admin") {
    throw new Response("Forbidden", { status: 403 });
  }

  return user;
}