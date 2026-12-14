// مسیریاب توابع سرور: /<نام-تابع> → پوشه همان تابع
// (نسخه ساده‌شده main در نصب شخصی Supabase؛ هر تابع خودش مجوز درخواست‌کننده را بررسی می‌کند)
const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') || '*',
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
    },
  });

Deno.serve(async (req: Request) => {
  const name = new URL(req.url).pathname.split('/').filter(Boolean)[0] || '';
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name) || name === 'main') {
    return json({ success: false, message: 'تابع پیدا نشد.' }, 404);
  }
  try {
    // @ts-ignore: EdgeRuntime در محیط اجرای Supabase تعریف شده است
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath: `/home/deno/functions/${name}`,
      memoryLimitMb: 128,
      workerTimeoutMs: 60_000,
      noModuleCache: false,
      importMapPath: null,
      envVars: Object.entries(Deno.env.toObject()),
    });
    return await worker.fetch(req);
  } catch (e) {
    console.error('function error', name, e);
    return json({ success: false, message: 'خطای داخلی سرور در اجرای تابع.' }, 500);
  }
});
