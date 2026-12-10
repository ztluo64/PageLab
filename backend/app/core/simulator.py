"""Unified page replacement simulation engine."""

from .algorithms import POLICIES


MIN_FRAMES = 2
MAX_FRAMES = 5
MAX_REFERENCES = 30


def validate_input(algorithm, references, frame_count):
    if not isinstance(algorithm, str):
        raise ValueError("Algorithm must be a string.")

    algorithm = algorithm.strip().upper()

    if algorithm not in POLICIES:
        raise ValueError(
            f"Unsupported algorithm: {algorithm}"
        )

    if type(frame_count) is not int:
        raise ValueError(
            "Frame count must be an integer."
        )

    if not MIN_FRAMES <= frame_count <= MAX_FRAMES:
        raise ValueError(
            "Frame count must be between 2 and 5."
        )

    if not isinstance(references, (list, tuple)):
        raise ValueError(
            "References must be a list or tuple."
        )

    if not 1 <= len(references) <= MAX_REFERENCES:
        raise ValueError(
            "Reference length must be between 1 and 30."
        )

    for page in references:
        if type(page) is not int or page < 0:
            raise ValueError(
                "Page numbers must be non-negative integers."
            )

    return algorithm


def explain(algorithm, page, hit, evicted, target):
    if hit:
        return f"Page {page} hits frame {target}."

    if evicted is None:
        return (
            f"Page {page} misses and enters "
            f"empty frame {target}."
        )

    reasons = {
        "FIFO": "oldest loaded page",
        "LRU": "least recently used page",
        "CLOCK": "page selected by the clock scan"
    }

    return (
        f"Page {page} misses. "
        f"Page {evicted} is replaced in frame {target}: "
        f"{reasons[algorithm]}."
    )


def simulate(algorithm, references, frame_count):
    algorithm = validate_input(
        algorithm,
        references,
        frame_count
    )

    references = list(references)
    frames = [None] * frame_count
    policy = POLICIES[algorithm](frame_count)

    steps = []
    hits = 0
    faults = 0

    for step, page in enumerate(references, start=1):

        frames_before = frames.copy()
        state_before = policy.snapshot()

        hit = page in frames
        evicted_page = None
        scan = []

        if hit:
            hits += 1
            target = frames.index(page)

        else:
            faults += 1

            target, scan = policy.choose(frames)
            evicted_page = frames[target]

            frames[target] = page

        policy.touch(
            index=target,
            step=step,
            hit=hit
        )

        steps.append({
            "step": step,
            "page": page,
            "hit": hit,
            "fault": not hit,

            "event": (
                "hit" if hit else
                "fill" if evicted_page is None else
                "replace"
            ),

            "frames_before": frames_before,
            "frames_after": frames.copy(),

            "target_frame": target,
            "evicted_page": evicted_page,

            "policy_state_before": state_before,
            "policy_state_after": policy.snapshot(),

            "clock_scan": scan,

            "cumulative_hits": hits,
            "cumulative_faults": faults,

            "explanation": explain(
                algorithm,
                page,
                hit,
                evicted_page,
                target
            )
        })

    total = len(references)

    return {
        "schema_version": "1.0",

        "input": {
            "algorithm": algorithm,
            "references": references,
            "frame_count": frame_count
        },

        "initial_state": {
            "frames": [None] * frame_count,
            "policy": POLICIES[algorithm](
                frame_count
            ).snapshot()
        },

        "steps": steps,

        "summary": {
            "total_references": total,
            "total_hits": hits,
            "total_faults": faults,
            "total_replacements": sum(
                s["evicted_page"] is not None
                for s in steps
            ),
            "hit_rate": hits / total,
            "fault_rate": faults / total
        },

        "final_state": {
            "frames": frames.copy(),
            "policy": policy.snapshot()
        }
    }


def compare(references, frame_count):
    return {
        algorithm: simulate(
            algorithm,
            references,
            frame_count
        )
        for algorithm in POLICIES
    }


def sensitivity(references):
    results = []

    for frame_count in range(
        MIN_FRAMES,
        MAX_FRAMES + 1
    ):
        comparisons = compare(
            references,
            frame_count
        )

        results.append({
            "frame_count": frame_count,
            "algorithms": {
                algorithm: result["summary"]
                for algorithm, result
                in comparisons.items()
            }
        })

    return results
