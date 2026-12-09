// 加载项首次启动的配置生成器：复用上游容器入口的 blankConfig，保证字段与上游一致。
// 只在 config.json 不存在时执行一次，已有配置绝不覆盖。
const fs = require('node:fs');
const path = require('node:path');
const { blankConfig } = require('./scripts/container-entrypoint.js');

const appRoot = __dirname;
const target = process.env.HOMESENSE_CONFIG_PATH;
if (!target) throw Error('缺少 HOMESENSE_CONFIG_PATH');

if (fs.existsSync(target)) {
  console.log('[homesense] 配置已存在，跳过初始化');
  process.exit(0);
}

// blankConfig 会清掉模板里所有以 _ 开头的说明字段，并把凭据、房间置空
const config = blankConfig(appRoot);
config.server = { ...config.server, host: '0.0.0.0', port: 8090 };

const haUrl = String(process.env.ADDON_HA_URL || '').trim();
const haToken = String(process.env.ADDON_HA_TOKEN || '').trim();
// 只有两者都给了才预填，否则留给网页向导填写
if (haUrl && haToken) config.homeAssistant = { url: haUrl, token: haToken };

fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
// 原子写入，避免半截配置被后续进程读到
const temp = `${target}.tmp-${process.pid}`;
fs.writeFileSync(temp, JSON.stringify(config, null, 2) + '\n', { mode: 0o600 });
fs.renameSync(temp, target);
console.log('[homesense] 已生成空白配置' + (haUrl && haToken ? '（含 Home Assistant 地址与令牌）' : ''));
