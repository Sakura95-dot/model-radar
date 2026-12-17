# 模型观测

自动采集各大实验室的新模型、公开价格和发布动态，并在同一页面里做横向对比、双模型对照和月度 API 成本估算。界面默认是简体中文，顶栏可以切换 English、日本語、한국어。选择会记在浏览器里，刷新后仍然保留。模型名和实验室名保持官方原文。

不需要填写任何模型厂商的 API 密钥。目录和价格来自公开接口 [OpenRouter](https://openrouter.ai/api/v1/models) 与 [Models.dev](https://models.dev/api.json)。发布动态来自 OpenAI、Claude、Google DeepMind、Google AI、Hugging Face 的 RSS，以及 Meta Llama、DeepSeek 的 GitHub Atom。某个来源失败时，页面继续显示上一次成功的结果。xAI 目前没有可用的公开 RSS，Grok 模型仍从目录中采集。

## 功能

- **最新模型发布动态**：按实验室、类别和关键词筛选，带日期、摘要和来源链接。
- **主流模型横向对比**：可排序的表格，以及旗舰模型的价格与上下文图表。
- **双模型并排对比**：对照上下文、价格、模态和特点。
- **场景选型与月度成本**：复杂推理、代码开发、高性价比、长文档、多模态五种场景，按每月输入和输出量估算美元费用。
- **采集状态**：显示上次采集时间、各来源是否成功，并可手动「立即刷新」。进程在缓存超过 5 小时后会再采集一次。

## 本地运行

需要 Node.js 20 或更新版本。

```bash
npm install
npm test
npm run dev
```

浏览器打开 `http://127.0.0.1:3000`。

生产模式：

```bash
npm run build
npm start
```

首次加载使用仓库里的 `data/baseline.json`，所以没有网络时也能看到一份目录。要重新抓取这份离线快照，运行 `npm run snapshot`。

不设置 `DATABASE_URL` 时，本地开发把缓存放在 `.pglite/`（已忽略，不会提交）。设置 `DATABASE_URL` 后改用 PostgreSQL，构建时的 `npm run build` 会执行 `migrations/` 里的迁移。迁移脚本在没有 `DATABASE_URL` 时会直接跳过。

## 部署

下面三种方式都使用仓库里的 Next.js 应用。公开采集不需要密钥。若希望多次重启之后仍保留采集结果，再提供一个 PostgreSQL 连接串 `DATABASE_URL`。没有该变量时，生产进程使用内存缓存，重启后会重新从 `data/baseline.json` 载入。

### Vercel

1. 在 Vercel 里 Import 这个 GitHub 仓库。
2. Framework Preset 选择 Next.js。
3. Build Command 填 `npm run build`，Install Command 保持 `npm install`。
4. 不要开启静态导出，也不要额外添加会改写输出目录的配置文件。
5. 需要持久缓存时，在项目的 Environment Variables 里加入 `DATABASE_URL`（可用 Neon、Supabase 或其他 Postgres）。构建阶段也要能读到它，迁移才会执行。

Vercel 按请求启动函数，进程内的定时采集不会一直运行。打开页面后仍可用「立即刷新」向公开来源再采集一次。

### Render

1. 新建 Web Service，连接到这个仓库。
2. Environment 选择 Node。
3. Build Command：`npm install && npm run build`
4. Start Command：`npm start`
5. Render 会提供 `PORT`，应用会监听这个端口。
6. 需要持久缓存时，添加 Postgres，并把连接串写入环境变量 `DATABASE_URL`。

### 自己的 Node.js 服务器

```bash
npm install
npm run build
npm start
```

默认监听 3000 端口。若环境里有 `PORT`，则监听该端口。前面用 Nginx 或 Caddy 反代即可。持久缓存同样只需要设置 `DATABASE_URL`。

请不要把 `.env`、数据库连接串或 `.pglite/` 提交进仓库。
