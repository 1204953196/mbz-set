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

# 预下载 embedding 模型到镜像内 HF 缓存（运行时 local_files_only 加载）
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2', device='cpu')"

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
