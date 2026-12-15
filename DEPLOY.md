# CI/CD 部署说明

## 流水线概览

- **CI**（`.github/workflows/ci.yml`）：push 到 main 或 PR 时触发
  - `mbz-back`：ruff + lint-imports + pytest（CI 内起 MySQL 8 服务容器）
  - `mbz-front`：vitest + 构建
  - `mbz-back-front`：构建
- **CD**（`.github/workflows/cd.yml`）：
  - **自动**：main 上的 CI 成功后自动触发（`workflow_run`），部署本次 CI 验证过的 commit
    SHA（镜像 tag 也是该 SHA）。CI 失败不会部署；
  - 仍支持打 tag `v*`（如 `v0.1.1`）或手动 `workflow_dispatch` 部署指定 tag/commit。
  1. SSH 登录服务器：`git fetch`（强制 HTTP/1.1 + 重试，避开国内 TLS 抖动）+
     `checkout <tag 或 commit SHA>`
  2. 按 tag 里的版本重写 `/opt/mbz/docker-compose.yml` 与 `compose.override.yml`
     （编排以仓库为准，服务器不用手工维护）
  3. 清掉没在用的旧镜像 → `docker compose build` → `docker compose up -d`
  4. 等 `/api/v1/health` 通过、两个前端 200，才算发版成功（失败会打印 backend 日志并让流水线红）
  5. **镜像在服务器上本地构建，不走 GHCR 拉取**：这台服务器到 ghcr.io 拉
     3.35G 的 torch 层实测只有 ~9KB/s，11G 后端镜像拉不完；而服务器上
     pip/npm 都走国内镜像，本地构建更快。BuildKit 层缓存留在服务器上，
     依赖不变时重建只要 1~2 分钟（首次要下 torch，约 5~10 分钟）。

## 一次性准备

### 1. 生成部署密钥（在本机执行，**不要把密码写进仓库**）

```powershell
ssh-keygen -t ed25519 -C "github-deploy" -f $env:USERPROFILE\.ssh\mbz_deploy
type $env:USERPROFILE\.ssh\mbz_deploy.pub | ssh root@119.91.121.85 "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"
```

（最后一步会要你输一次服务器密码；之后 GitHub 均用密钥登录。）

### 2. 配置 GitHub Secrets（仓库 Settings → Secrets and variables → Actions）

| Secret | 值 |
|---|---|
| `SERVER_HOST` | 服务器 IP |
| `SERVER_USER` | `root` |
| `SERVER_SSH_KEY` | `mbz_deploy`（**私钥**文件的全部内容） |

（CD 不再从 GHCR 拉镜像，所以不需要 `GHCR_USER` / `GHCR_TOKEN`。）

### 3. 服务器准备（root@服务器）

```bash
# 安装 docker（含 compose 插件），已装可跳过
curl -fsSL https://get.docker.com | bash
mkdir -p /opt/mbz
# CD 会在 /opt/mbz/repo 里 checkout tag 再本地构建，所以这里要有仓库克隆
git clone https://github.com/1204953196/mbz-set.git /opt/mbz/repo

# embedding 模型缓存：从已有镜像里抽一份（约 460MB），运行时只读挂进 /app/hf-cache。
# 新机器没有旧镜像时，把 Dockerfile 的 SKIP_MODEL_DOWNLOAD 去掉让它自己下一次即可。
docker create --name mbz-model ghcr.io/1204953196/mbz-set/mbz-back:latest true
docker cp mbz-model:/app/hf-cache /opt/mbz/hf-cache
docker rm -f mbz-model
```

`/opt/mbz/compose.override.yml` 由 CD 每次发版重写（构建上下文指向 `./repo/*`，
并通过 `SKIP_MODEL_DOWNLOAD=1` 跳过镜像内的模型下载），内容大致是：

```yaml
services:
  milvus:
    build: ./repo/milvus-lite
  mbz-back:
    build:
      context: ./repo/mbz-back
      args:
        SKIP_MODEL_DOWNLOAD: "1"
  mbz-front:
    build: ./repo/mbz-front
  mbz-back-front:
    build: ./repo/mbz-back-front
  mbz-practice-worker:
    image: ghcr.io/${GHCR_REPO:-OWNER/mbz-set}/mbz-back:${MBZ_TAG:-latest}
    container_name: mbz-practice-worker
    restart: unless-stopped
    command: ["python", "-m", "api.practice_worker"]
    env_file: .env
    environment:
      - MYSQL_HOST=${MYSQL_HOST:-mysql}
      - KB_VECTOR_STORE=${KB_VECTOR_STORE:-milvus}
      - MILVUS_URI=${MILVUS_URI:-http://milvus:19530}
      - MILVUS_TIMEOUT=${MILVUS_TIMEOUT:-60}
    extra_hosts:
      - "host.docker.internal:host-gateway"
    volumes:
      - ./hf-cache:/app/hf-cache:ro
      # shared DeepSeek call-budget ledger, same named volume as mbz-back
      - llm-usage:/app/.deepseek-usage
    depends_on:
      mysql:
        condition: service_healthy
      milvus:
        condition: service_healthy
```

其中 `llm-usage` 是 `docker-compose.yml` 里声明的具名卷，`mbz-back` 与 `mbz-practice-worker` 挂载同一份 DeepSeek 调用额度账本（容器内路径都是 `/app/.deepseek-usage`），两个容器的调用额度互相扣减；容器重建不会丢计数，因为计数写在卷里而不是容器文件系统。

在 `/opt/mbz/.env` 写入后端配置（参考 `mbz-back/.env.example`）：

```env
GHCR_REPO=你的GitHub用户名/mbz-set
# 必须与服务器上实际构建/运行的镜像 tag 一致（CD 会 export 成待发布 tag）。
# 缺失或对不上时，docker compose 会去找 :latest 镜像；本机没有该 tag，
# 且 ghcr.io 拉取会被拒，最终报 "No such image" 导致服务起不来。
# 下面这个值只是当前版本的示例，发版后请同步改成新 tag（服务器上可从
# docker inspect mbz-back --format '{{.Config.Image}}' 反查实际在跑的 tag）。
MBZ_TAG=v0.1.1
APP_ENV=prod
DEBUG=false
MYSQL_HOST=host.docker.internal
MYSQL_PORT=3306
MYSQL_USER=...
MYSQL_PASSWORD=...
MYSQL_DATABASE=mbz
# fake = 离线假实现：答疑接口不会真正调用模型，只会退回"课件原文摘录"。
# 线上要真模型，必须是 deepseek 并配好下面的 key。
LLM_PROVIDER=deepseek
LLM_MODEL=qwen-plus
DEEPSEEK_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
DEEPSEEK_API_KEY=你的key
CORS_ORIGINS=http://119.91.121.85
SEED_ON_STARTUP=true
```

### 4. 修改 compose 中的镜像名

`docker-compose.yml` 里默认占位 `OWNER/mbz-set`，改成你的 `<GitHub用户名>/mbz-set`（或在 `/opt/mbz/.env` 里设 `GHCR_REPO`）。

## 发布

平时只需 push 到 main，CI 全绿后 CD 会自动部署该 commit；也可以显式打版本 tag：

```powershell
git tag -a v0.1.1 -m "发版说明"
git push origin v0.1.1
```

流水线会自动同步代码、在服务器上构建并 `up -d`。回滚：在服务器 `/opt/mbz` 下执行

```bash
git -C repo checkout --force v上一个版本
MBZ_TAG=v上一个版本 docker compose build && MBZ_TAG=v上一个版本 docker compose up -d
```

（发版后旧镜像会被清掉，所以回滚要重新 build 一次。）

## 端口约定

- `mbz-front`（主前端）：80/443（nginx 内已配置 `/api/` 反代到后端）
- `mbz-back-front`（咨询端）：8080
- `mbz-back`：仅监听 127.0.0.1:8000，通过 nginx 反代访问，不直接暴露公网
- MySQL：宿主机原生服务，容器经 `host.docker.internal` 访问

## 注意

- 服务器密码只用于第一次下发公钥，后续一律走 SSH 密钥；切勿把密码写进任何仓库文件。
- 镜像不再推 GHCR 也不再从 GHCR 拉：ghcr.io 到这台服务器的带宽实测只有 ~9KB/s，
  11G 的后端镜像永远拉不完。历史上推过的那批 GHCR 包可以在 GitHub 包设置里删掉，
  避免占私有包存储额度。
- 前端构建期的 `VITE_API_BASE` 默认 `/api/v1`（与 nginx 反代路径匹配），如需覆盖可在 Dockerfile build 阶段加 `ARG/ENV`。

## 向量库（Milvus Lite）

资料库切片的向量存在向量库里，不再落本地 `embeddings.npy`。

- **为什么是 Milvus Lite**：完整版 Milvus standalone 约需 4GB 内存，
  服务器只有 1.9GB 内存，跑起来会把 MySQL 一起拖垮；
  Milvus Lite 是单进程服务，常驻内存约 90MB。
- **客户端不变**：后端用官方 `pymilvus`，走标准 Milvus gRPC 协议，
  集合与检索 API 与完整版一致。将来换完整版 Milvus，只要把 `MILVUS_URI`
  指到新地址，业务代码一行都不用改。
- **端口**：容器内 19530，只映射到 `127.0.0.1`，不暴露公网。

### 服务器上的环境变量（写在 `/opt/mbz/.env`）

```env
# 检索底座：milvus = 向量写进向量库；local = 本地 .npy
KB_VECTOR_STORE=milvus
MILVUS_URI=http://milvus:19530
MILVUS_TIMEOUT=60
```

### 切换到向量库后必须重建索引

索引版本号对应物理集合名（`teaching_kb_v1` / `sales_kb_v1`）。
切换底座后旧的本地索引不会自动进集合，**必须重建一次**，
否则检索会显式空检索（后台会打 ERROR 日志）：

```bash
# 后台接口触发重建（需要管理员令牌）
curl -X POST http://127.0.0.1:8000/api/v1/admin/kb/indexes/rebuild \
  -H "X-Admin-Token: <令牌>" -H "Content-Type: application/json" \
  -d '{"kbType": "teaching"}'

# 重建后用检索测试确认能命中
curl -X POST http://127.0.0.1:8000/api/v1/admin/kb/search-test \
  -H "X-Admin-Token: <令牌>" -H "Content-Type: application/json" \
  -d '{"kbType": "teaching", "query": "怎么申请退款"}'
```

集合数据落在 docker 卷 `milvus-data`（容器内 `/data/milvus`），
`docker compose down` 不删卷；确认不要了再 `docker volume rm mbz_milvus-data`。
