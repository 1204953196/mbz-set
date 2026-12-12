# ---- build ----
FROM python:3.11-slim AS base
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple \
    HF_ENDPOINT=https://hf-mirror.com \
    HF_HOME=/app/hf-cache

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 预下载 embedding 模型到镜像内 HF 缓存（运行时 local_files_only 加载）。
# - 下载走 BuildKit 持久缓存挂载：模型先进 /hf-cache（构建缓存，不占镜像层），
#   再拷进 /app/hf-cache；以后即使这层失效，重下也只是从本地缓存搬运。
# - 加超时并允许失败：国内到 hf-mirror 会被限速/限流，构建不该被它卡死。
# - 已经用 compose 把宿主机 ./hf-cache 挂进来的部署（比如这台腾讯云），
#   直接传 --build-arg SKIP_MODEL_DOWNLOAD=1 跳过下载，构建只剩 pip。
ARG SKIP_MODEL_DOWNLOAD=0
RUN --mount=type=cache,target=/hf-cache \
    if [ "$SKIP_MODEL_DOWNLOAD" = "1" ]; then \
      echo "SKIP_MODEL_DOWNLOAD=1：跳过模型预下载，运行期由 compose 挂载 ./hf-cache"; \
    else \
      ( timeout 900 env HF_HOME=/hf-cache python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2', device='cpu')" \
        && mkdir -p /app/hf-cache \
        && cp -a /hf-cache/. /app/hf-cache/ ) \
      || echo "WARN: embedding 模型预下载失败或超时，运行期依赖 compose 挂载的 ./hf-cache"; \
    fi

COPY alembic.ini pyproject.toml ./
COPY alembic ./alembic
COPY api ./api
COPY contexts ./contexts
COPY shared ./shared
COPY scripts ./scripts
COPY data ./data

COPY .env.example .env.example

# 运行时环境变量由 docker-compose 注入，不写入镜像
EXPOSE 8000
# 启动前自动执行数据库迁移
CMD ["sh", "-c", "alembic upgrade head && uvicorn api.main:app --host 0.0.0.0 --port 8000"]
