import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { authenticatedAPI } from "../lib/api";
import UserNameChange from "./UserNameChange";
import { beforeEach } from "vitest";

vi.mock("../lib/api", () => ({
  authenticatedAPI: {
    GET: vi.fn(),
    PATCH: vi.fn(),
  },
}));

beforeEach(() => vi.clearAllMocks());

test("取得したユーザー名が表示される", async () => {
  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "テストユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  render(<UserNameChange />);

  expect(await screen.findByText("テストユーザー")).toBeInTheDocument();
});

test("ユーザー名を変更すると表示が更新される", async () => {
  const user = userEvent.setup();

  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更前ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  vi.mocked(authenticatedAPI.PATCH).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更後ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  render(<UserNameChange />);

  // 初回のデータ取得と表示を待つ
  expect(await screen.findByText("変更前ユーザー")).toBeInTheDocument();

  const input = screen.getByRole("textbox", {
    name: "新しいユーザー名：",
  });

  // 入力して送信する
  await user.type(input, "変更後ユーザー");

  await user.click(screen.getByRole("button", { name: "変更" }));

  // 送信した内容を確認する
  expect(authenticatedAPI.PATCH).toHaveBeenCalledWith("/api/v1/me", {
    body: {
      userName: "変更後ユーザー",
    },
  });

  // 応答を受けた画面の表示を確認する
  expect(
    await screen.findByText("ユーザー名の変更に成功しました。"),
  ).toBeInTheDocument();

  expect(screen.getByText("変更後ユーザー")).toBeInTheDocument();
  expect(input).toHaveValue("");
});

test("空白だけで送信されると、エラーが表示され、PATCHが呼ばれない", async () => {
  const user = userEvent.setup();

  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更前ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  render(<UserNameChange />);
  // 初回のデータ取得と表示を待つ
  await screen.findByText("変更前ユーザー");
  // 空白を入力して送信する
  await user.type(
    screen.getByRole("textbox", { name: "新しいユーザー名：" }),
    " ",
  );
  await user.click(screen.getByRole("button", { name: "変更" }));

  expect(authenticatedAPI.PATCH).not.toHaveBeenCalled();

  expect(screen.getByText("変更前ユーザー")).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "ユーザー名を入力してください。",
  );
});

test("新しいユーザー名の前後に空白がある場合は、前後の空白を除いて送信する。", async () => {
  const user = userEvent.setup();

  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更前ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  vi.mocked(authenticatedAPI.PATCH).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更後ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  render(<UserNameChange />);

  const input = await screen.findByRole("textbox", {
    name: "新しいユーザー名：",
  });

  await user.type(input, " 変更後ユーザー ");
  await user.click(screen.getByRole("button", { name: "変更" }));

  expect(authenticatedAPI.PATCH).toHaveBeenCalledWith("/api/v1/me", {
    body: {
      userName: "変更後ユーザー",
    },
  });

  expect(
    await screen.findByText("ユーザー名の変更に成功しました。"),
  ).toBeInTheDocument();
});

test("変更中の表示が「変更中...」になり、入力欄とボタンが無効になる", async () => {
  const user = userEvent.setup();

  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更前ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  vi.mocked(authenticatedAPI.PATCH).mockImplementationOnce(
    () => new Promise(() => {}),
  );

  render(<UserNameChange />);

  const input = await screen.findByRole("textbox", {
    name: "新しいユーザー名：",
  });

  await user.type(input, "変更後ユーザー");
  await user.click(screen.getByRole("button", { name: "変更" }));

  expect(input).toBeDisabled();

  const button = screen.getByRole("button", {
    name: "変更中...",
  });

  expect(button).toBeDisabled();

  await user.click(button);

  expect(authenticatedAPI.PATCH).toHaveBeenCalledTimes(1);
});

test("PATCHが失敗するとエラーが表示され、再度操作できる", async () => {
  const user = userEvent.setup();

  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更前ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  vi.mocked(authenticatedAPI.PATCH).mockResolvedValue({
    error: {},
    response: new Response(null, { status: 500 }),
  });

  render(<UserNameChange />);

  const input = await screen.findByRole("textbox", {
    name: "新しいユーザー名：",
  });
  const button = await screen.findByRole("button", { name: "変更" });

  await user.type(input, "変更後ユーザー");
  await user.click(button);

  expect(authenticatedAPI.PATCH).toHaveBeenCalledWith("/api/v1/me", {
    body: {
      userName: "変更後ユーザー",
    },
  });

  expect(await screen.findByText("変更前ユーザー")).toBeInTheDocument();
  expect(
    await screen.findByText("ユーザー名の変更に失敗しました。500"),
  ).toBeInTheDocument();
  expect(input).toBeEnabled();
  expect(input).toHaveValue("変更後ユーザー");
  expect(button).toBeEnabled();
});

test("GETが失敗するとエラーが表示され、エラー画面が表示される", async () => {
  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    error: {},
    response: new Response(null, { status: 500 }),
  });

  render(<UserNameChange />);

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "ユーザー情報を取得できませんでした。500",
  );
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});

test("PATCHの通信が失敗した場合のエラー表示と操作再開", async () => {
  const user = userEvent.setup();

  vi.mocked(authenticatedAPI.GET).mockResolvedValue({
    data: {
      id: 1,
      role: "general",
      userName: "変更前ユーザー",
    },
    response: new Response(null, { status: 200 }),
  });

  vi.mocked(authenticatedAPI.PATCH).mockRejectedValue(
    new TypeError("Failed to fetch"),
  );

  render(<UserNameChange />);

  const input = await screen.findByRole("textbox", {
    name: "新しいユーザー名：",
  });
  const button = await screen.findByRole("button", { name: "変更" });

  await user.type(input, "変更後ユーザー");
  await user.click(button);

  expect(authenticatedAPI.PATCH).toHaveBeenCalledWith("/api/v1/me", {
    body: {
      userName: "変更後ユーザー",
    },
  });

  expect(await screen.findByText("変更前ユーザー")).toBeInTheDocument();
  expect(await screen.findByText("Failed to fetch")).toBeInTheDocument();
  expect(input).toBeEnabled();
  expect(input).toHaveValue("変更後ユーザー");
  expect(button).toBeEnabled();
});
