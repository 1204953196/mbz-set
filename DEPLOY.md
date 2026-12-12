# CI/CD 部署说明

## 流水线概览

- **CI**（`.github/workflows/ci.yml`）：push 到 main 或 PR 时触发
  - `mbz-back`：ruff + lint-imports + pytest（CI 内起 MySQL 8 服务容器）
  - `mbz-front`：vitest + 构建
  - `mbz-back-front`：构建
- **CD**（`.github/workflows/cd.yml`）：打 tag `v*`（如 `v0.1.0`）时触发
  1. 构建三个 Docker 镜像并推送到 GHCR（带版本号与 `latest` 标签）
  2. SSH 登录服务器执行 `docker compose pull && docker compose up -d`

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
| `GHCR_USER` | 你的 GitHub 用户名 |
| `GHCR_TOKEN` | GitHub PAT（勾选 `read:packages`），供服务器拉取私有镜像 |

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
MBZ_TAG=v上一个版本 docker compose up -d
```

## 端口约定

- `mbz-front`（主前端）：80/443（nginx 内已配置 `/api/` 反代到后端）
- `mbz-back-front`（咨询端）：8080
- `mbz-back`：仅监听 127.0.0.1:8000，通过 nginx 反代访问，不直接暴露公网
- MySQL：宿主机原生服务，容器经 `host.docker.internal` 访问

## 注意

- 服务器密码只用于第一次下发公钥，后续一律走 SSH 密钥；切勿把密码写进任何仓库文件。
- GHCR 镜像默认私有，服务器拉取需要 `GHCR_TOKEN`；若仓库公开可省略。
- 前端构建期的 `VITE_API_BASE` 默认 `/api/v1`（与 nginx 反代路径匹配），如需覆盖可在 Dockerfile build 阶段加 `ARG/ENV`。
