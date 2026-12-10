"""Independent page-level oracles for the final PageLab audit.

The reference model uses page order for FIFO/LRU and a rotating list of
slots for Clock rather than the production policy classes. No API,
database, external packages (other than pytest), or GPU are needed.
"""
from itertools import product
from random import Random

import pytest

from app.core.simulator import simulate


ALGORITHMS = ("FIFO", "LRU", "CLOCK")


def reference_trace(algorithm, references, capacity):
    frames = [None] * capacity
    order = []  # page identities, oldest or least recently used first
    ring = list(range(capacity))  # next Clock candidate at the head
    bits = [0] * capacity
    last = {}
    hits = faults = replacements = 0

    def state():
        if algorithm == "FIFO":
            return {"queue": [frames.index(p) for p in order]}
        if algorithm == "LRU":
            return {"last_used": [last.get(p, -1) for p in frames]}
        return {"reference_bits": bits[:], "pointer": ring[0]}

    initial = {"frames": frames[:], "policy": state()}
    steps = []
    for t, page in enumerate(references, 1):
        before = frames[:]
        previous_policy = state()
        hit = page in before
        evicted = None
        scan = []

        if hit:
            hits += 1
            target = before.index(page)
        else:
            faults += 1
            if algorithm == "CLOCK":
                while True:
                    target = ring[0]
                    candidate = before[target]
                    bit = bits[target]
                    if candidate is None or bit == 0:
                        scan.append({
                            "frame": target, "page": candidate,
                            "bit_before": bit,
                            "action": "fill_empty" if candidate is None else "replace",
                        })
                        ring.append(ring.pop(0))
                        break
                    scan.append({
                        "frame": target, "page": candidate,
                        "bit_before": bit, "action": "second_chance",
                    })
                    bits[target] = 0
                    ring.append(ring.pop(0))
            elif None in before:
                target = before.index(None)
            else:
                target = before.index(order[0])

            evicted = before[target]
            if evicted is not None:
                replacements += 1
                if algorithm != "CLOCK":
                    order.remove(evicted)
            frames[target] = page

        if algorithm == "FIFO" and not hit:
            order.append(page)
        elif algorithm == "LRU":
            if hit:
                order.remove(page)
            order.append(page)
            last[page] = t
        elif algorithm == "CLOCK":
            bits[target] = 1

        steps.append({
            "step": t,
            "page": page,
            "hit": hit,
            "fault": not hit,
            "event": "hit" if hit else "fill" if evicted is None else "replace",
            "frames_before": before,
            "frames_after": frames[:],
            "target_frame": target,
            "evicted_page": evicted,
            "policy_state_before": previous_policy,
            "policy_state_after": state(),
            "clock_scan": scan,
            "cumulative_hits": hits,
            "cumulative_faults": faults,
        })

    total = len(references)
    return initial, steps, {
        "total_references": total,
        "total_hits": hits,
        "total_faults": faults,
        "total_replacements": replacements,
        "hit_rate": hits / total,
        "fault_rate": faults / total,
    }, {"frames": frames[:], "policy": state()}


def audit_case(algorithm, references, capacity):
    result = simulate(algorithm, references, capacity)
    initial, steps, summary, final = reference_trace(
        algorithm, references, capacity
    )
    context = (algorithm, references, capacity)
    assert result["input"] == {
        "algorithm": algorithm, "references": list(references),
        "frame_count": capacity,
    }, context
    assert result["initial_state"] == initial, context
    assert len(result["steps"]) == len(steps), context
    for actual, expected in zip(result["steps"], steps):
        observed = {key: actual[key] for key in expected}
        assert observed == expected, (context, expected["step"])
    assert result["summary"] == summary, context
    assert result["final_state"] == final, context


@pytest.mark.parametrize("algorithm", ALGORITHMS)
def test_exhaustive_short_sequences(algorithm):
    # 4 + 16 + ... + 4096 = 5460 sequences, 4 capacities.
    for length in range(1, 7):
        for refs in product(range(4), repeat=length):
            for capacity in range(2, 6):
                audit_case(algorithm, refs, capacity)


@pytest.mark.parametrize("algorithm", ALGORITHMS)
def test_random_full_length_sequences(algorithm):
    rng = Random(777)
    for _ in range(100):
        refs = [rng.randrange(10) for _ in range(30)]
        for capacity in range(2, 6):
            audit_case(algorithm, refs, capacity)


def test_lru_stack_property():
    rng = Random(778)
    for _ in range(100):
        refs = [rng.randrange(10) for _ in range(30)]
        results = [simulate("LRU", refs, n) for n in range(2, 6)]
        for smaller, larger in zip(results, results[1:]):
            for a, b in zip(smaller["steps"], larger["steps"]):
                sa = {p for p in a["frames_after"] if p is not None}
                sb = {p for p in b["frames_after"] if p is not None}
                assert sa <= sb, (refs, a["step"])
                assert a["cumulative_faults"] >= b["cumulative_faults"]
