# PageLab

交互式页面置换与虚拟内存实验平台  
Interactive Page Replacement Laboratory

操作系统原理课内实践 · 题目二：页面置换策略与缺页现象验证。

## 功能

- FIFO、LRU、Clock 三种确定性页面置换算法。
- 自定义访问序列和 2–5 个页框；初始页框为空。
- 单步、回退、自动播放、完整轨迹，以及 Clock 引用位与指针扫描回放。
- 三算法对照、页框容量敏感性、Belady 异常观察。
- 七个预置实验、JSON / CSV 导出、算法原理与实验指南。

## 架构

React + TypeScript + Vite 前端，原生 CSS、SVG 与 Lucide 图标。Python 3.11 + FastAPI 后端统一执行算法，前端不重复实现置换逻辑。无需 GPU、数据库或用户认证。

```text
PageLab/
├── backend/         # 算法、模拟引擎、REST API 与自动化测试
├── frontend/        # 交互界面和实验可视化
└── docs/            # OpenAPI、验证材料
```

## 本地启动

在仓库根目录配置后端（已有 pagelab 环境可跳过创建与安装）：

```bash
conda create -n pagelab python=3.11 pip -y
conda activate pagelab
python -m pip install -r backend/requirements.txt
bash backend/run.sh
```

另开终端，从仓库根目录启动前端。Node.js 至少 20.19 或 22.12（建议使用仍受支持的 LTS 版本）。

```bash
cd frontend
npm install
npm run build
npm run dev
```

若已有 package-lock.json，使用 npm ci 代替 npm install。浏览器打开 http://localhost:5173 。开发服务器默认仅绑定 127.0.0.1，前端 /api 请求通过 Vite 转发至 127.0.0.1:8765。远程开发使用 SSH 端口转发。

详细说明：[后端](backend/README.md) · [前端](frontend/README.md) · [OpenAPI](docs/openapi.json)。

## 正确性验证

从仓库根目录运行：

```bash
conda activate pagelab
cd backend
python -m pytest tests/ -v
```

初始后端冻结版本 backend-v1.0.0 已在 dkdserver 通过 61 项自动化测试，见 [原始测试记录](docs/validation/backend_tests.txt)。最终验收分支另外提供独立参考模型审计：枚举四种页号、长度 1–6 的全部非空序列，并进行随机长序列对照与 LRU 栈包含性质检查。新增审计的实际通过状态以最新运行日志为准。

参考数据：[预置实验完整轨迹](docs/validation/preset_experiments.json) · [汇总表](docs/validation/preset_summary.csv)。有限测试并非对任意输入的形式化证明。

## 组员实验与交付

1. 从实验中心选择案例，或在模拟器中配置自定义参数。
2. 在运行前独立提出假设；用单步轨迹与人工推演核对。
3. 导出 JSON / CSV，保留原始输入、算法规则、输出和分析。
4. 完成三类访问模式、短序列人工核对、FIFO Belady 异常及 LRU 对照。
5. 记录真实大模型关键交互、验证证据与个人认识变化；每位成员均须参与原理分析和结果核对。

小组分工、最终 commit SHA、线上演示网址和提交材料以小组实际完成情况填写，不预先编造。课程报告与个人分析通过课程要求的渠道提交，不必公开到网页。

## 部署说明

当前为已实现的本地前后端开发版。公网部署仍需配置实际 FastAPI 服务及前端静态文件的同源代理（或独立 API 域名与受限 CORS）。Cloudflare Pages 只托管静态前端不能替代常驻 FastAPI 服务。正式验收前应验证线上入口与本地结果一致。不要直接暴露共享实验室开发服务器。
