# html-paste

粘贴 HTML 源码，生成公开链接，供他人通过浏览器访问。

## 功能

- 管理后台：登录、粘贴 HTML、保存/更新
- 历史列表：查看、编辑、删除、复制公开链接
- 公开访问：`/p/{slug}` 直接返回 HTML 内容

## 本地开发

```bash
cp .env.example .env
# 编辑 .env 中的 ADMIN_PASSWORD
npm install
npm run dev
```

打开 `http://127.0.0.1:8080`

## 服务器部署（Oracle + Cloudflare Tunnel）

```bash
git clone https://github.com/yizhishuai/html-paste.git
cd html-paste
cp .env.example .env
# 设置 ADMIN_PASSWORD 和 SESSION_SECRET
npm install --production
sudo cp deploy/html-paste.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now html-paste
```

Cloudflare Tunnel 增加 ingress（示例）：

```yaml
  - hostname: paste.symbian.homes
    service: http://localhost:8080
  - service: http_status:404
```

```bash
cloudflared tunnel route dns claw paste.symbian.homes
sudo systemctl restart cloudflared
```

## 环境变量

| 变量 | 说明 | 默认 |
|------|------|------|
| `PORT` | 监听端口 | `8080` |
| `ADMIN_PASSWORD` | 管理后台密码 | 必填 |
| `SESSION_SECRET` | Cookie 签名密钥 | 随机 |
| `DATA_DIR` | 页面数据目录 | `./data` |

## API

- `POST /api/auth/login` — 登录
- `GET /api/pages` — 历史列表（需登录）
- `POST /api/pages` — 创建
- `PUT /api/pages/:id` — 更新
- `DELETE /api/pages/:id` — 删除
- `GET /p/:slug` — 公开页面

## 服务器 Git 工作流（已验证）

在 Oracle 服务器上可直接：

```bash
cd ~/html-paste
git checkout -b feat/your-branch
# 修改代码...
git add -A && git commit -m "your message"
git push -u origin feat/your-branch
gh pr create --title "your title" --body "your description"
```
