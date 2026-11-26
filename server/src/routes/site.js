import { requireAdmin } from '../auth.js';
import { CODE } from '../http.js';
import { getSiteConfigRow, serializeSiteConfig, updateSiteConfig } from '../state.js';

export default function registerSiteRoutes(router) {
  router.get('/api/v1/site/config', async () => {
    const row = await getSiteConfigRow();
    return { code: CODE.OK, message: 'OK', data: serializeSiteConfig(row) };
  });

  router.put('/api/v1/admin/site/config', async (ctx) => {
    await requireAdmin(ctx);
    const config = await updateSiteConfig(ctx.body || {});
    return {
      code: CODE.OK,
      message: '站点全局参数已保存',
      data: config,
    };
  });
}