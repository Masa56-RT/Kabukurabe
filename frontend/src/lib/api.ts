// API通信の設定を行うファイル
import createClient, { type Middleware } from "openapi-fetch";
import type { paths } from "../types/api";

const baseUrl = window.location.origin;

const excludedPaths = ["/api/v1/auth/login", "/api/v1/auth/password/normal"];

// 複数のAPIが同時に401を返した場合の重複遷移を防ぐ
let isRedirecting = false;

const authMiddleware: Middleware = {
  onResponse({ response, schemaPath }) {
    if (response.status !== 401) return;
    if (excludedPaths.includes(schemaPath)) return;
    if (isRedirecting) return;

    isRedirecting = true;
    window.location.replace("/login?reason=login_required");
  },
};

const createApiClient = () => {
  const client = createClient<paths>({
    baseUrl,
    // credentials:"same-origin"
  });

  client.use(authMiddleware);

  return client;
};

export const authenticatedAPI = createApiClient();
