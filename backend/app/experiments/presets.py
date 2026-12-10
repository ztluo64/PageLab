"""Reproducible experiment presets for PageLab."""

from copy import deepcopy


BELADY = [
    1, 2, 3, 4, 1, 2,
    5, 1, 2, 3, 4, 5
]


EXPERIMENTS = [

    {
        "id": "E01",
        "title": "循环访问",
        "category": "access_pattern",
        "required": True,
        "description": "固定工作集中的页面反复循环访问。",
        "question": "当工作集大于页框数量时，三种算法的表现如何？",
        "references": [1, 2, 3, 4] * 5,
        "frame_count": 3,
        "algorithms": ["FIFO", "LRU", "CLOCK"],
        "mode": "compare"
    },

    {
        "id": "E02",
        "title": "局部集中访问",
        "category": "access_pattern",
        "required": True,
        "description": "访问序列包含两个局部工作集。",
        "question": "较强的访问局部性是否有利于降低缺页率？",
        "references": (
            [1, 2, 1, 3, 2, 1] * 2
            + [4, 5, 4, 6, 5, 4] * 2
        ),
        "frame_count": 3,
        "algorithms": ["FIFO", "LRU", "CLOCK"],
        "mode": "compare"
    },

    {
        "id": "E03",
        "title": "局部访问夹杂一次性扫描",
        "category": "access_pattern",
        "required": True,
        "description": "重复访问热点页面，中间插入一次性页面扫描。",
        "question": "一次性扫描会如何影响热点页面的保留？",
        "references": (
            [1, 2, 1, 2, 1, 2]
            + [3, 4, 5, 6, 7, 8]
            + [1, 2, 1, 2, 1, 2]
        ),
        "frame_count": 3,
        "algorithms": ["FIFO", "LRU", "CLOCK"],
        "mode": "compare"
    },

    {
        "id": "E04",
        "title": "Belady 异常验证",
        "category": "anomaly",
        "required": True,
        "description": "经典 FIFO Belady 异常访问序列。",
        "question": "增加页框数量是否一定能够减少缺页次数？",
        "references": BELADY.copy(),
        "frame_count": 3,
        "compare_frame_counts": [3, 4],
        "algorithms": ["FIFO", "LRU", "CLOCK"],
        "mode": "sensitivity"
    },

    {
        "id": "E05",
        "title": "FIFO 与 LRU 决策差异",
        "category": "mechanism",
        "required": False,
        "description": "通过重复访问改变页面最近使用顺序。",
        "question": "为什么 FIFO 和 LRU 会选择不同的淘汰页面？",
        "references": [1, 2, 3, 1, 4, 1],
        "frame_count": 3,
        "algorithms": ["FIFO", "LRU"],
        "mode": "compare"
    },

    {
        "id": "E06",
        "title": "Clock 第二次机会",
        "category": "mechanism",
        "required": False,
        "description": "展示引用位清零与时钟指针循环扫描。",
        "question": "Clock 如何在所有引用位均为 1 时选择淘汰页？",
        "references": [1, 2, 3, 4, 2, 5],
        "frame_count": 3,
        "algorithms": ["CLOCK"],
        "mode": "simulate"
    },

    {
        "id": "E07",
        "title": "页框容量敏感性",
        "category": "sensitivity",
        "required": False,
        "description": "在不同页框容量下比较三种算法。",
        "question": "不同置换策略对页框容量变化的敏感程度是否相同？",
        "references": [
            1, 2, 3, 1, 2, 4, 1, 2,
            5, 1, 2, 3, 4, 5, 1, 2
        ],
        "frame_count": 3,
        "compare_frame_counts": [2, 3, 4, 5],
        "algorithms": ["FIFO", "LRU", "CLOCK"],
        "mode": "sensitivity"
    }
]


def list_experiments():
    return deepcopy(EXPERIMENTS)


def get_experiment(experiment_id):
    experiment_id = experiment_id.upper()

    for experiment in EXPERIMENTS:
        if experiment["id"] == experiment_id:
            return deepcopy(experiment)

    return None
