# HomeSense 知家 · Home Assistant 加载项

把 [blueteenwang/smarthome](https://github.com/blueteenwang/smarthome)（知家 / HomeSense）封装成 Home Assistant 的**加载项（Add-on）**，在 HA 里一键安装、直接读取 HA 的实体，并把数据放在 Supervisor 托管的 `/data` 里。

> 本仓库是**第三方非官方封装**，与上游作者无隶属关系。版权归上游作者 all rights 保留，使用条款见 [LICENSE](LICENSE) 与 [MODIFICATIONS.md](MODIFICATIONS.md)。

## 它是什么

HomeSense 是一个本地优先的家庭智能控制台：3D 户型、设备卡片、摄像头画面理解、自动化建议。它自己不直连米家/涂鸦等设备，而是通过 **Home Assistant 的长期访问令牌** 读写 HA 的实体与服务。

- 技术栈：Node.js 22 + 内置 SQLite，前端零打包，单进程
- 端口：`8090`
- 数据：全部落在加载项数据目录 `/data`（配置、账号、快照、SQLite 运行账本）

## 安装

1. HA 打开 **设置 → 应用 → 安装应用**（HA 2026.2 之前叫「设置 → 加载项 → 加载项商店」），右上角 `⋮` → **仓库**，填入：

   ```
   https://github.com/michaelggr/homesense-addon
   ```

   然后**刷新页面**，列表底部会出现 **HomeSense 知家** 的卡片。

   > ⚠️ 不要在 **设置 → Marketplace（市场）→ 从 GitHub 链接添加** 里填这个地址。Marketplace 只安装集成、仪表盘卡片、主题和模板，**不安装应用**，会报
   > `michaelggr/homesense-addon holds apps, the Marketplace does not install apps.`
   > 这是正常的：应用（原加载项）只能从应用商店的「仓库」入口添加。

2. 打开 **HomeSense 知家** → **安装**。
   首次安装会在你的 HA 上本地构建镜像（拉 npm 依赖 + ffmpeg，约 2–5 分钟，需联网）。

3. 启动加载项前可以先在**配置**页填好下面几项，再点启动：

   | 选项 | 说明 |
   | --- | --- |
   | `admin_username` / `admin_password` | 预置管理员，装好后直接用这组账号登录 |
   | `ha_url` / `ha_token` | 预置 HA 地址与长期访问令牌，跳过向导里的连接步骤 |
   | `setup_code` | 不用预置账号时，用这个码在网页上创建管理员（32 位以上字母数字） |
   | `access_token` | 局域网 API 兼容凭据（≥24 位），不填会自动生成 |
   | `ga_measurement_id` | 产品统计，**默认留空即关闭**（上游默认开启） |

4. 打开 Web UI：`http://<你的 HA 地址>:8090/`
   - 没预置管理员时，页面会要求输入**初始化码**与你自定义的账号密码。初始化码打印在**加载项日志**里，形如 `首次初始化码：xxxx`。
   - 预置了 `admin_username/admin_password` 的话，直接登录即可。

5. 登录后进 设置 → Home Assistant，填写地址与令牌并测试保存：
   - 地址：`http://homeassistant:8123`（加载项内部访问 HA 的标准地址；也可填 HA 的局域网 IP）
   - 令牌：HA → 个人资料 → 安全 → 长期访问令牌 → 创建

## 端口与访问

| 项 | 值 |
| --- | --- |
| 容器内/宿主机端口 | `8090`（可在加载项配置里改成别的宿主端口） |
| Web UI | `http://[HOST]:[PORT:8090]/` |
| 健康检查 | `/healthz`（无鉴权，供 Supervisor 看门狗使用） |

加载项**不使用 ingress**：上游前端大量使用绝对路径（`/login`、`/home3d/...`），在 ingress 的子路径代理下会失效。所以直接走端口映射，用独立地址访问。

## 数据与备份

`/data` 下三个位置是关键：

```
/data/config/config.json   配置文件（含 HA 令牌、模型 key、摄像头 RTSP）
/data/runtime/             账号、会话、SQLite 账本、自动生成的访问令牌
/data/snapshots /data/audio 摄像头快照与音频缓存
```

HA 的**完整备份**会包含加载项的 `/data`；也可以单独备份这个目录。**换机器或重装时整套拷回，不要只拷 config.json。**

## 与上游的差异

见 [MODIFICATIONS.md](MODIFICATIONS.md)。要点：

- 数据目录改为 `/data`，配置首次启动自动生成空白版本
- 默认关闭 GA4 产品统计（可填 measurement id 开启）
- 默认不安装 `onnxruntime-node` / `sharp`（省下数百 MB 和构建时间），因此**本机人体/宠物检测不可用**；画面理解走你配置的 OpenAI 兼容视觉模型
- `app/` 目录是上游 v0.3.0 源码，**未改动业务代码**

## 已知限制

- 上游仍是开发版（v0.3.x），不承诺生产级稳定；异常时先看加载项日志
- 只构建 `amd64` / `aarch64`；ARMv7（老树莓派）不支持
- 摄像头 RTSP 需要 ffmpeg（镜像已内置），但首帧、帧率取决于源、编码、网络
- 首次构建需要联网；离线环境请先在本机 `docker build` 再推送到 HA

## 许可

上游采用 **Community License 1.0**：个人与家庭非商业自用免费；企业/组织内部部署、转售、OEM、收费托管等须另行取得上游作者的商业授权（[COMMERCIAL_LICENSE.md](COMMERCIAL_LICENSE.md)）。商业使用请直接联系上游作者，与本仓库无关。

本仓库仅提供加载项封装，按同一许可分发，未获得任何商业授权。
