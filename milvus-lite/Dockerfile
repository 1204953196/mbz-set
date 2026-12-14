# Milvus Lite 服务端：单进程 gRPC 服务，常驻内存约 90MB。
#
# 为什么不用完整版 Milvus standalone：standalone 需要约 4GB 内存，
# 本机（119.91.121.85）总内存只有 1.9GB，跑不动，会把 MySQL 一起拖垮。
#
# 客户端仍然是官方 pymilvus，走的是标准 Milvus gRPC 协议，
# 集合、索引、search 的 API 与完整版一致：
# 将来换完整版 Milvus，只要把 MILVUS_URI 指过去，业务代码一行都不用改。
FROM python:3.11-slim
ENV PIP_INDEX_URL=https://pypi.tuna.tsinghua.edu.cn/simple
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install "pymilvus==3.0.4" "milvus-lite==3.2.2"
COPY server.py /app/server.py
EXPOSE 19530
CMD ["python", "/app/server.py"]
