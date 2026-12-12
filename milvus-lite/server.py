"""Milvus Lite 服务端进程（容器入口）。

milvus-lite 把整个 Milvus 服务压进一个进程：
- 数据落在 data_dir 指定的单个文件里（本项目用 /data/milvus/mbz.db）；
- 对外暴露标准 gRPC 端口 19530，官方 pymilvus 客户端可直接连。

start_server_in_thread 返回后服务已经在后台跑起来了，
主线程保持存活即可（容器主进程退出会导致服务停止）。
"""

import logging
import time

logging.basicConfig(level=logging.INFO)

from milvus_lite.adapter.grpc.server import start_server_in_thread

DATA_DIR = "/data/milvus/mbz.db"
HOST = "0.0.0.0"
PORT = 19530


def main() -> None:
    server, _db, port = start_server_in_thread(
        data_dir=DATA_DIR, host=HOST, port=PORT
    )
    print(f"MILVUS_LITE_LISTENING port={port} data={DATA_DIR}", flush=True)
    while True:
        time.sleep(3600)


if __name__ == "__main__":
    main()
