# PageLab Frontend

交互式页面置换实验平台前端。React + TypeScript + Vite，所有算法计算由冻结的 FastAPI 后端负责。界面采用独立 CSS、Lucide 图标与 SVG 图表，不额外引入图表库或 CSS 框架。

## 本地联调

在仓库根目录打开两个终端。

终端 A（后端）：

```bash
conda activate pagelab
bash backend/run.sh
```

终端 B（前端）：

```bash
cd frontend
node --version
npm install
npm run build
npm run dev
```

前端默认监听 127.0.0.1:5173，Vite 将 /api 转发至 http://127.0.0.1:8765。两个服务均默认不暴露公网。Node.js 需满足 Vite 7 的要求（20.19+ 或 22.12+，建议使用受支持的 LTS 版本）。首次安装生成 package-lock.json 后应将其纳入版本控制，后续通过 npm ci 复现。

Windows 使用 SSH 转发端口（将主机名换成实际 SSH 地址或别名）：

```powershell
ssh -N -L 5173:127.0.0.1:5173 pg@dkdserver
```

浏览器打开 http://localhost:5173 。

## 页面

- 项目概览：课程主题、算法简介、快捷实验入口。
- 交互模拟：自定义参数、生成轨迹、单步、后退、自动播放、Clock 扫描回放、JSON/CSV 导出。
- 算法对比：三算法统一输入、同步回放、缺页率对比、容量曲线、异常观察、对照 JSON。
- 实验中心：从后端读取 E01–E07，载入后允许修改输入。
- 原理文档：模型假设、伪代码、实验记录与验证要求。

## 验收清单

1. npm run build 成功，且浏览器打开后无控制台错误。
2. 后端状态为在线，实验中心有七个案例。
3. 模拟经典序列 1,2,3,4,1,2,5,1,2,3,4,5，FIFO 三页框结果为 9 次缺页。
4. 前进、后退、重置、完整运行与自动播放的数据一致；Clock 使用 1,2,3,4 三页框核对清零和指针事件。
5. 对照页验证 FIFO 三页框 9 次、四页框 10 次；LRU 分别为 10 次和 8 次。
6. 验证页号 0、非法页号、超过 30 次访问、离线错误提示。
7. JSON/CSV 导出与后端轨迹一致，浅色/深色和窄屏布局可用。

## 部署边界

开发/预览代理不随静态 dist 文件部署。生产环境优先采用同源反向代理，令 /api 指向实际 FastAPI 服务。若独立部署前端，可构建时指定 VITE_API_BASE_URL，但后端必须明确配置对应的 CORS 规则。PAGELAB_BACKEND_URL 仅改变本地 Vite 代理目标，不会修改静态产物内的 API 地址。不要直接对公网开放实验室开发服务器。正式托管尚未配置。

当前前端代码需在 dkdserver 完成依赖安装、构建和浏览器验收后再合并至 main。
