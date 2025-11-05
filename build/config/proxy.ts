import type { ProxyOptions } from 'vite';
import { createServiceConfig } from '../../src/utils/service';

/**
 * Set http proxy
 *
 * @param env - The current env
 * @param isDev - Is development environment
 */
export function createViteProxy(env: Env.ImportMeta, isDev: boolean) {
  const isEnableHttpProxy = isDev && env.VITE_HTTP_PROXY === 'Y';

  if (!isEnableHttpProxy) return undefined;

  const { baseURL, proxyPattern, other } = createServiceConfig(env);

  const proxy: Record<string, ProxyOptions> = createProxyItem({ baseURL, proxyPattern });

  other.forEach(item => {
    Object.assign(proxy, createProxyItem(item));
  });

  return proxy;
}

// function createProxyItem(item: App.Service.ServiceConfigItem) {
//   const proxy: Record<string, ProxyOptions> = {};
//
//   proxy[item.proxyPattern] = {
//     target: item.baseURL,
//     changeOrigin: true,
//     rewrite: path => path.replace(new RegExp(`^${item.proxyPattern}`), '')
//   };
//
//   return proxy;
// }
function createProxyItem(
  item: App.Service.ServiceConfigItem,
  env?: Env.ImportMeta
) {
  const proxy: Record<string, ProxyOptions> = {};

  proxy[item.proxyPattern] = {
    target: item.baseURL,
    changeOrigin: true,
    rewrite: path => {
      const newPath = path.replace(new RegExp(`^${item.proxyPattern}`), '');
      console.log(`🔁 Proxy Rewrite: "${path}" -> "${newPath}"`);
      return newPath;
    },
    configure: (proxy, options) => {
      // 代理请求开始时的日志
      proxy.on('proxyReq', (proxyReq, req, res) => {
        const timestamp = new Date().toISOString();
        console.log(`➡️ [${timestamp}] Proxy Request:`, {
          method: req.method,
          originalUrl: req.originalUrl || req.url,
          proxyUrl: `${options.target}${req.url}`,
          headers: req.headers
        });
      });

      // 代理响应时的日志
      proxy.on('proxyRes', (proxyRes, req, res) => {
        const timestamp = new Date().toISOString();
        console.log(`⬅️ [${timestamp}] Proxy Response:`, {
          statusCode: proxyRes.statusCode,
          statusMessage: proxyRes.statusMessage,
          method: req.method,
          url: req.url,
          target: options.target
        });
      });

      // 代理错误时的日志
      proxy.on('error', (err, req, res) => {
        const timestamp = new Date().toISOString();
        console.error(`❌ [${timestamp}] Proxy Error:`, {
          error: err.message,
          method: req.method,
          url: req.url,
          target: options.target
        });

        // 可选：返回错误响应
        if (!res.headersSent) {
          res.writeHead(500, {
            'Content-Type': 'application/json'
          });
        }
        res.end(JSON.stringify({
          code: 500,
          message: `Proxy error: ${err.message}`,
          data: null
        }));
      });

      // 当目标服务器关闭时的日志
      proxy.on('close', (req, socket, head) => {
        console.log(`🔌 [${new Date().toISOString()}] Proxy connection closed`);
      });

      // 当代理请求超时的日志
      proxy.on('timeout', (req, res) => {
        console.warn(`⏰ [${new Date().toISOString()}] Proxy request timeout`);
      });
    },

    // 可选：添加超时配置
    timeout: 30000,

    // 可选：启用详细日志
    logLevel: 'debug',

    // 可选：在响应头中添加调试信息
    headers: {
      'X-Proxy-Target': item.baseURL,
      'X-Proxy-Pattern': item.proxyPattern
    }
  };

  console.log(`🎯 Proxy configured: "${item.proxyPattern}" -> "${item.baseURL}"`);

  return proxy;
}
