# PageLab Backend

PageLab 页面置换与虚拟内存实验平台的后端服务。所有模拟均在 CPU 上运行，无需 GPU、数据库或用户认证。

## 1. 环境配置

从仓库根目录执行：

```bash
conda create -n pagelab python=3.11 pip -y
conda activate pagelab
python -m pip install -r backend/requirements.txt
```

已创建 `pagelab` 环境的开发者无需重复创建。依赖包括 FastAPI、Uvicorn、Pydantic、Pytest 和 HTTPX。

## 2. 启动与测试

从仓库根目录执行：

```bash
conda activate pagelab
bash backend/run.sh
```

默认监听 `127.0.0.1:8765`。

- 健康检查：http://127.0.0.1:8765/api/health
- Swagger UI：http://127.0.0.1:8765/docs
- OpenAPI：http://127.0.0.1:8765/openapi.json

另开终端，从仓库根目录执行测试：

```bash
conda activate pagelab
cd backend
python -m pytest tests/ -v
```

启动脚本默认仅绑定本地回环地址。生产环境需要单独配置后端托管或反向代理；不要直接暴露共享实验室服务器。

## 3. 算法与实验协议

| 算法 | 淘汰规则 | 命中时的更新 |
|---|---|---|
| FIFO | 最早装入的页面 | 不调整队列 |
| LRU | 最久未被访问的页面 | 更新最近访问步骤 |
| CLOCK | 循环扫描，选择引用位为 0 的页框 | 引用位置 1，指针不移动 |

Clock 初始指针为 0，引用位全部为 0；缺页时扫描到空页框直接装入，遇到引用位为 1 的已占用页框则清零并继续扫描。装入后引用位置 1，指针前进一位并循环。

- 单进程，所有页框初始为空。
- 页框数：2–5；访问序列长度：1–30。
- 页号：非负整数；API 上限为 9007199254740991，保证 JavaScript 整数精度。
- 页框编号从 0 开始；访问步骤从 1 开始。
- 缺页率 = 缺页次数 / 访问次数；命中率 = 命中次数 / 访问次数。API 返回比例（0–1）。
- 空页框以 JSON null 表示；页号 0 是合法页面。
- 所有模拟无状态、确定性执行；每次请求从空页框重新开始。

## 4. REST API v1

| 方法 | 路径 | 功能 |
|---|---|---|
| GET | /api/health | 后端健康检查 |
| GET | /api/algorithms | 算法信息与输入约束 |
| POST | /api/simulate | 单算法完整轨迹 |
| POST | /api/compare | 相同输入下三算法对比 |
| POST | /api/sensitivity | 2–5 个页框的容量敏感性 |
| GET | /api/experiments | 预置实验 |
| GET | /api/experiments/{id} | 指定实验详情 |
| POST | /api/export | JSON 或 CSV 下载 |

### 单算法请求

```json
{
  "algorithm": "FIFO",
  "references": [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5],
  "frame_count": 3
}
```

算法 ID 为 FIFO、LRU 或 CLOCK。compare 请求只包含 references 和 frame_count；sensitivity 请求只包含 references；export 请求在 simulate 请求基础上增加 format（json 或 csv，默认 json）。

### 响应约定

simulate 返回 schema_version、input、initial_state、steps、summary 和 final_state。每一步包括访问页、命中/缺页、事件类型（hit/fill/replace）、访问前后页框、目标页框、淘汰页、策略状态、Clock 扫描轨迹、累计指标和解释。

compare 返回 input 和 results，其中 results 以算法 ID 为键，对应完整模拟结果。sensitivity 返回 input 和 results，其中每项包含 frame_count 与 algorithms（以算法 ID 为键的统计摘要）。非法请求返回 HTTP 422；不存在的实验返回 HTTP 404。

完整接口以实际运行的 OpenAPI 和 JSON 响应为准。当前 OpenAPI 主要定义请求模型，响应结构尚未全部声明为 Pydantic 响应模型。

## 5. 预置实验

| 编号 | 内容 |
|---|---|
| E01 | 循环访问 |
| E02 | 局部集中访问 |
| E03 | 局部访问夹杂一次性扫描 |
| E04 | Belady 异常 |
| E05 | FIFO 与 LRU 决策差异 |
| E06 | Clock 第二次机会 |
| E07 | 页框容量敏感性 |

JSON 导出保存完整单算法轨迹，CSV 导出每次访问的状态及统计，使用 UTF-8 BOM 以便 Excel 读取。预置实验仅作为可复现输入，组员仍须独立提出假设、人工推演和分析。

## 6. 已完成的开发环境验证

在 dkdserver 上，Python 3.11.18 环境中的后端实现已实际通过：

- 32 项核心算法测试、29 项 API 集成测试，共 61 项（0.78 秒）。
- 600 组固定随机种子的状态不变量检查。
- 7 个预置实验执行。
- Uvicorn 启动及真实 HTTP 健康检查、模拟接口和 Swagger 请求。

经典 Belady 序列的缺页次数：

| 页框数 | FIFO | LRU | CLOCK |
|---:|---:|---:|---:|
| 2 | 12 | 12 | 12 |
| 3 | 9 | 10 | 9 |
| 4 | 10 | 8 | 10 |
| 5 | 5 | 5 | 5 |

以上为开发环境实际验证记录，不等同于对所有输入的形式化证明。完整日志和实验轨迹应由开发服务器重新生成并提交，课程要求的个人人工核对仍需独立完成。

## 7. 前端联调

前端统一调用后端 API，不重复实现算法。建议开发阶段使用 Vite Proxy 将 /api 转发至 http://127.0.0.1:8765，避免不必要的跨域配置。正式公网部署方式待定。
