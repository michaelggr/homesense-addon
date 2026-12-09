# =============================================================================
# HomeSense 知家 — Home Assistant 加载项镜像
# 上游：https://github.com/blueteenwang/smarthome（Community License 1.0）
# 本文件为加载项封装，改动说明见仓库根目录 MODIFICATIONS.md
# =============================================================================
# 基础镜像直接用官方 node:22-bookworm-slim（多架构 manifest），
# 因为上游依赖 node:sqlite，需要 Node >= 22.5；HA 的 alpine 基础镜像 Node 版本偏旧。
ARG BUILD_FROM=node:22-bookworm-slim
FROM ${BUILD_FROM}

ARG BUILD_VERSION=0.3.0
ARG BUILD_ARCH

# 上游默认把私有数据写在源码目录，加载项统一改为 /data（Supervisor 会做备份）
ENV NODE_ENV=production \
    HOMESENSE_DATA_DIR=/data/runtime \
    HOMESENSE_CONFIG_PATH=/data/config/config.json \
    HOMESENSE_HOST=0.0.0.0 \
    LANG=C.UTF-8

# ffmpeg 处理 RTSP 音视频；tini 负责 PID 1 信号转发（否则 ffmpeg 子进程会留僵尸）
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        ffmpeg \
        ca-certificates \
        tini \
        curl \
        tzdata && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app

# 先装依赖再拷源码，源码改动可复用缓存层
# --omit=optional：跳过 onnxruntime-node / sharp（本机人体检测用，体积约数百 MB）。
# 应用对二者是懒加载且异常已捕获，缺失时本机检测不可用，其余功能不受影响。
COPY app/package.json app/package-lock.json ./
RUN ONNXRUNTIME_NODE_INSTALL=skip npm ci --omit=dev --omit=optional --no-audit --no-fund

COPY app/ /app/
COPY addon-bootstrap.js /app/addon-bootstrap.js
COPY run.sh /run.sh
RUN chmod +x /run.sh && \
    mkdir -p /data/config /data/runtime /data/snapshots /data/audio

# 上游把快照与音频写到 HOMESENSE_DATA_DIR 下，这里确保目录存在
EXPOSE 8090

HEALTHCHECK --interval=30s --timeout=8s --start-period=30s --retries=3 \
    CMD ["curl", "-fsS", "--max-time", "5", "http://127.0.0.1:8090/healthz"]

ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/run.sh"]
