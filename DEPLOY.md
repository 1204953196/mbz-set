# CI/CD 部署说明

## 流水线概览

- **CI**（`.github/workflows/ci.yml`）：push 到 main 或 PR 时触发
  - `mbz-back`：ruff + lint-imports + pytest（CI 内起 MySQL 8 服务容器）
  - `mbz-front`：vitest + 构建
  - `mbz-back-front`：构建
- **CD**（`.github/workflows/cd.yml`）：打 tag `v*`（如 `v0.1.0`）时触发
  1. 构建四个 Docker 镜像（`mbz-back` / `mbz-front` / `mbz-back-front` / `mbz-milvus`）
     并推送到 GHCR（带版本号与 `latest` 标签）
  2. 把仓库里的 `docker-compose.yml` 同步到 `/opt/mbz`（编排以仓库为准）
  3. SSH 登录服务器：清理没在用的旧镜像 → `docker compose pull && docker compose up -d`
     → 再清一次（服务器盘 49G，一个后端镜像 11G，留历史版本会把盘写满）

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
| `GHCR_USER` | 可选，默认用触发者的 GitHub 用户名 |
| `GHCR_TOKEN` | 可选，默认用本次运行的 `GITHUB_TOKEN`（有效期随 job，够一次发版拉镜像用）；想用长期令牌再单独配一个带 `read:packages` 的 PAT |

### 3. 服务器准备（root@服务器）

```bash
# 安装 docker（含 compose 插件），已装可跳过
curl -fsSL https://get.docker.com | bash
mkdir -p /opt/mbz
# 把仓库根目录的 docker-compose.yml 拷到 /opt/mbz/docker-compose.yml
```

在 `/opt/mbz/.env` 写入后端配置（参考 `mbz-back/.env.example`）：

```env
GHCR_REPO=你的GitHub用户名/mbz-set
MBZ_TAG=latest
APP_ENV=prod
DEBUG=false
MYSQL_HOST=host.docker.internal
MYSQL_PORT=3306
MYSQL_USER=...
MYSQL_PASSWORD=...
MYSQL_DATABASE=mbz
LLM_PROVIDER=fake
CORS_ORIGINS=http://119.91.121.85
SEED_ON_STARTUP=true
```

### 4. 修改 compose 中的镜像名

`docker-compose.yml` 里默认占位 `OWNER/mbz-set`，改成你的 `<GitHub用户名>/mbz-set`（或在 `/opt/mbz/.env` 里设 `GHCR_REPO`）。

## 发布

```powershell
git tag v0.1.0
git push origin main --tags
```

流水线会自动构建镜像并部署到服务器。回滚：在服务器 `/opt/mbz` 下执行

```bash
MBZ_TAG=v上一个版本 docker compose pull && MBZ_TAG=v上一个版本 docker compose up -d
```

（旧镜像在发版后会被清掉，所以回滚要带 `pull`；GHCR 上的历史 tag 不会被删。）

## 端口约定

- `mbz-front`（主前端）：80/443（nginx 内已配置 `/api/` 反代到后端）
- `mbz-back-front`（咨询端）：8080
- `mbz-back`：仅监听 127.0.0.1:8000，通过 nginx 反代访问，不直接暴露公网
- MySQL：宿主机原生服务，容器经 `host.docker.internal` 访问

## 注意

- 服务器密码只用于第一次下发公钥，后续一律走 SSH 密钥；切勿把密码写进任何仓库文件。
- GHCR 镜像默认私有，服务器拉取需要 `GHCR_TOKEN`；若仓库公开可省略。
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
