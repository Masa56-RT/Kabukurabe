// API通信の設定を行うファイル
import createClient from "openapi-fetch";
import type { paths } from "../types/api";

const baseUrl = window.location.origin;

const createApiClient = () =>
  createClient<paths>({
    baseUrl,
    // credentials:"same-origin"
  });

export const authenticatedAPI = createApiClient()
