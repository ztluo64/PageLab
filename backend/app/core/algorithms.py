"""Page replacement policies."""

from collections import deque


class FIFO:
    name = "FIFO"

    def __init__(self, frame_count):
        self.queue = deque()

    def choose(self, frames):
        if None in frames:
            return frames.index(None), []

        return self.queue[0], []

    def touch(self, index, step, hit):
        if hit:
            return

        if index in self.queue:
            self.queue.remove(index)

        self.queue.append(index)

    def snapshot(self):
        return {
            "queue": list(self.queue)
        }


class LRU:
    name = "LRU"

    def __init__(self, frame_count):
        self.last_used = [-1] * frame_count

    def choose(self, frames):
        if None in frames:
            return frames.index(None), []

        index = min(
            range(len(frames)),
            key=lambda i: self.last_used[i]
        )

        return index, []

    def touch(self, index, step, hit):
        self.last_used[index] = step

    def snapshot(self):
        return {
            "last_used": self.last_used.copy()
        }


class Clock:
    name = "CLOCK"

    def __init__(self, frame_count):
        self.frame_count = frame_count
        self.reference_bits = [0] * frame_count
        self.pointer = 0

    def choose(self, frames):
        scan = []

        while True:
            index = self.pointer
            page = frames[index]
            bit = self.reference_bits[index]

            if page is None:
                scan.append({
                    "frame": index,
                    "page": page,
                    "bit_before": bit,
                    "action": "fill_empty"
                })
                return index, scan

            if bit == 0:
                scan.append({
                    "frame": index,
                    "page": page,
                    "bit_before": bit,
                    "action": "replace"
                })
                return index, scan

            scan.append({
                "frame": index,
                "page": page,
                "bit_before": bit,
                "action": "second_chance"
            })

            self.reference_bits[index] = 0
            self.pointer = (
                self.pointer + 1
            ) % self.frame_count

    def touch(self, index, step, hit):
        self.reference_bits[index] = 1

        if not hit:
            self.pointer = (
                index + 1
            ) % self.frame_count

    def snapshot(self):
        return {
            "reference_bits": self.reference_bits.copy(),
            "pointer": self.pointer
        }


POLICIES = {
    "FIFO": FIFO,
    "LRU": LRU,
    "CLOCK": Clock
}
