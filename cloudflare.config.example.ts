// cf 使用全局安装版本，项目内不安装 cf 依赖，因此直接导出配置对象。
export default {
  worker: {
    name: 'private-bin',
    entrypoint: './src/worker/index.ts',
    compatibilityDate: '2026-06-09',
    compatibilityFlags: ['nodejs_compat'],
    workersDev: false,
    domains: ['bin.example.com'],
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: true,
    },
    triggers: [
      {
        type: 'scheduled',
        schedule: '*/5 * * * *',
      },
    ],
    env: {
      ASSETS: {
        type: 'assets',
      },
      DB: {
        type: 'd1',
        name: 'private-bin',
        id: '<YOUR_D1_DATABASE_ID>',
      },
      ALLOW_PASSKEY_REGISTRATION: {
        type: 'text',
        value: 'false',
      },
      PUBLIC_ORIGIN: {
        type: 'text',
        value: 'https://bin.example.com',
      },
      RP_ID: {
        type: 'text',
        value: 'bin.example.com',
      },
      SESSION_TTL_DAYS: {
        type: 'text',
        value: '30',
      },
      AUTH_RATE_LIMITER: {
        type: 'rate-limit',
        namespace: '2026090901',
        simple: {
          limit: 30,
          period: 60,
        },
      },
      CREATE_RATE_LIMITER: {
        type: 'rate-limit',
        namespace: '2026090902',
        simple: {
          limit: 10,
          period: 60,
        },
      },
    },
    observability: {
      enabled: true,
      headSamplingRate: 1,
    },
  },
};
