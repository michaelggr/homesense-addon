# 修改说明（相对上游 blueteenwang/smarthome v0.3.0）

依据上游 Community License 1.0 第 2 条，个人非商业分享修改版需**保留许可与版权声明**并**标明修改内容**。本文件即为该标识。

## 未修改的部分

`homesense/app/` 是从上游 `master`（v0.3.0）原样复制的源码，包含 `server.js`、`lib/`、`home3d/`、`vendor/`、`scripts/`、前端页面与 `LICENSE` / `COMMERCIAL_LICENSE.md`。**没有改动任何业务逻辑。**

复制时排除了：`.git/`、`test/`、`docs/`、`distribution/`、`redesign/`、`*.md` 文档、本地 `config.json`、运行期目录（`snapshots/`、`audio/`、`runtime/`）。

## 新增的加载项封装

| 文件 | 作用 |
| --- | --- |
| `homesense/config.yaml` | HA 加载项元数据：端口 8090、webui、watchdog、配置项与校验 |
| `homesense/Dockerfile` | 基于 `node:22-bookworm-slim`（上游同样使用），装 ffmpeg/tini，拷入 `app/` 并 `npm ci` |
| `homesense/run.sh` | 把 HA 配置翻译成环境变量；首次启动生成配置；可选预置管理员 |
| `homesense/addon-bootstrap.js` | 首次启动生成空白 `config.json`，复用上游 `blankConfig()` 保证字段一致 |
| `homesense/DOCS.md` | HA 界面里的文档页 |
| `homesense/translations/` | 配置项的中英文名称与说明 |
| `homesense/icon.png` / `logo.png` | 加载项图标（本仓库用 `tools/make-icons.js` 程序化生成） |
| `.github/workflows/build.yml` | 每次推送校验 amd64/aarch64 镜像能否构建 |

## 运行期行为的差异

1. **数据目录**：`HOMESENSE_DATA_DIR=/data/runtime`、`HOMESENSE_CONFIG_PATH=/data/config/config.json`，让 Supervisor 备份覆盖全部家庭数据（上游原生运行默认写在源码目录）。
2. **监听地址**：`HOMESENSE_HOST=0.0.0.0`（加载项必须从容器外可访问）。访问令牌由上游入口脚本自动生成到 `/data/runtime/.access-token`，也可用加载项配置项 `access_token` 指定。
3. **首次初始化**：上游的「本机回环才能建管理员」限制在容器里不成立，因此走上游自带的**初始化码**通道（`HOMESENSE_SETUP_TOKEN`）。加载项会在首次启动时自动生成并打印到日志；也可用配置项 `setup_code` 固定。
4. **产品统计**：`HOMESENSE_GA_MEASUREMENT_ID` 默认置空，即不向上游作者的 GA4 上报任何数据。需要时在配置里填 measurement id 即可恢复上游默认行为。
5. **可选依赖**：镜像构建使用 `npm ci --omit=optional`，不装 `onnxruntime-node` 与 `sharp`（体积各数百 MB）。上游对这两个模块是懒加载且捕获了异常，缺失时 `本机人体/宠物检测` 会返回 `detector_unavailable`，其余功能不受影响。
6. **不使用 ingress**：上游前端使用绝对路径，在 ingress 子路径下会 404，因此只提供端口映射访问。
7. **反向新增**：未修改上游代码，因此若上游发布新版本，更新方式是把 `homesense/app/` 整目录替换为新版源码，再确认 `Dockerfile` 里 COPY 的文件清单仍然齐全。
