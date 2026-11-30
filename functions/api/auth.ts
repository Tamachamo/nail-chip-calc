import { Env, errorResponse, jsonResponse } from '../../server/cf-env';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const expectedPasscode = env.APP_PASSCODE?.trim();
  if (!expectedPasscode) {
    return errorResponse(
      '環境変数 APP_PASSCODE が設定されていません。Cloudflare Pages の環境変数に4桁コードを設定してください。',
      500
    );
  }

  let body: { passcode?: string };
  try {
    body = await request.json();
  } catch {
    return errorResponse('リクエスト形式が不正です。', 400);
  }

  const passcode = String(body.passcode ?? '').trim();
  if (!/^\d{4}$/.test(passcode)) {
    return errorResponse('4桁の数字を入力してください。', 400);
  }

  if (passcode !== expectedPasscode) {
    return errorResponse('パスコードが違います。', 401);
  }

  return jsonResponse({ ok: true });
};
