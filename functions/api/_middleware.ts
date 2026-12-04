import {
  Env,
  ensureCategorySchema,
  errorResponse,
} from '../../server/cf-env';

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, next } = context;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  const url = new URL(request.url);
  if (url.pathname === '/api/auth') {
    return next();
  }

  const expectedPasscode = env.APP_PASSCODE?.trim();
  if (!expectedPasscode) {
    return errorResponse(
      'サーバー側の環境変数 APP_PASSCODE が設定されていません。Cloudflare Pages の設定を確認してください。',
      500
    );
  }

  const providedPasscode = request.headers.get('X-Passcode')?.trim();
  if (!providedPasscode || providedPasscode !== expectedPasscode) {
    return errorResponse('パスコードが正しくありません。', 401);
  }

  try {
    await ensureCategorySchema(env.DB);
    return await next();
  } catch (err) {
    console.error('API Error:', err);
    return errorResponse('サーバーエラーが発生しました。', 500);
  }
};
