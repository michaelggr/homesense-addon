# HomeSense 知家

本地优先的家庭智能控制台，通过 Home Assistant 的长期访问令牌读写实体。包含 3D 户型、设备卡片、摄像头画面理解与自动化建议。

- 端口：`8090`
- 数据目录：`/data`（配置、账号、快照、SQLite 账本）
- 上游：<https://github.com/blueteenwang/smarthome>（Community License 1.0，非官方封装）

## 安装位置

本加载项属于 HA 的**应用（App，2026.2 之前的叫法是 Add-on / 加载项）**，从 **设置 → 应用 → 安装应用 → ⋮ → 仓库** 添加本仓库地址安装。

**不要**在「设置 → Marketplace（市场）→ 从 GitHub 链接添加」里添加：Marketplace 只装集成、仪表盘卡片、主题和模板，不装应用，会提示 `holds apps, the Marketplace does not install apps.`

## 首次使用

1. **启动应用**，然后打开 Web UI：`http://<你的 HA 地址>:8090/`
2. 页面会要求输入**初始化码**并创建管理员账号：
   - 初始化码在加载项的**日志**里，形如 `首次初始化码：xxxxxxx`
   - 若已在配置里填了 `admin_username` / `admin_password`，直接登录即可，不需要初始化码
3. 登录后进 **设置 → Home Assistant**：
   - 地址填 `http://homeassistant:8123`（加载项内部访问 HA 的标准地址，也可填局域网 IP）
   - 令牌来自 HA：**个人资料 → 安全 → 长期访问令牌 → 创建**
   - 点测试，确认可以读到实体再保存
4. 保存后会同步 HA 的空间与设备；摄像头、AI 模型可稍后按需添加。

> 初始化码只在「尚未创建管理员」时有效。创建完成后日志里不再出现，也无法再次初始化。

## 配置项

| 选项 | 默认 | 说明 |
| --- | --- | --- |
| `timezone` | `Asia/Shanghai` | 容器与服务时区 |
| `admin_username` | 空 | 预置管理员用户名（3–40 位字母数字） |
| `admin_password` | 空 | 预置管理员密码（8–256 位）。仅在没有账号时创建一次 |
| `ha_url` | 空 | 首次启动预填的 HA 地址 |
| `ha_token` | 空 | HA 长期访问令牌；与 `ha_url` 同时填写才会预填 |
| `setup_code` | 空 | 固定初始化码，32 位以上字母数字（可含 `-` `_`），不填则自动生成 |
| `access_token` | 空 | 局域网 API 兼容凭据，≥24 位；不填自动生成到 `/data/runtime/.access-token` |
| `ga_measurement_id` | 空 | 产品统计 GA4 编号，**留空即关闭** |

改了配置要**重启加载项**才生效。预置账号只在账号文件不存在时创建，之后改密码请在应用内操作。

## 数据与备份

`/data` 里包含全部家庭数据：

```
/data/config/config.json     配置（HA 令牌、模型 key、摄像头 RTSP）
/data/runtime/               账号、会话、SQLite 账本、访问令牌
/data/snapshots、/data/audio  摄像头快照与音频缓存
```

HA 的完整备份会自动包含 `/data`。换机或重装时**整套拷回**，不要只拷 `config.json`。

## 已知限制

- 镜像默认不装 `onnxruntime-node` / `sharp`，因此**本机人体/宠物检测不可用**；画面理解使用你配置的 OpenAI 兼容视觉模型
- 上游为开发版（v0.3.x），非商业稳定发行
- 仅支持 `amd64` / `aarch64`
- 摄像头 RTSP 依赖镜像内置的 ffmpeg，实际帧率取决于源、编码与网络
- 不使用 ingress，只提供端口访问

## 许可

上游采用 Community License 1.0：个人与家庭非商业自用免费。企业部署、转售、OEM、收费托管等需另行取得上游作者授权。本封装未获得任何商业授权，仅按同许可分发。
