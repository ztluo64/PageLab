"""Export complete simulation traces."""

import csv
import io
import json


def export_json(result):
    return json.dumps(
        result,
        ensure_ascii=False,
        indent=2
    )


def export_csv(result):
    buffer = io.StringIO(newline="")

    fields = [
        "schema_version",
        "algorithm",
        "frame_count",
        "step",
        "page",
        "event",
        "hit",
        "fault",
        "frames_before",
        "frames_after",
        "target_frame",
        "evicted_page",
        "policy_state_before",
        "policy_state_after",
        "clock_scan",
        "cumulative_hits",
        "cumulative_faults",
        "total_references",
        "total_faults",
        "total_hits",
        "fault_rate",
        "hit_rate",
        "explanation"
    ]

    writer = csv.DictWriter(buffer, fieldnames=fields)
    writer.writeheader()

    for step in result["steps"]:

        row = {
            "schema_version": result["schema_version"],
            "algorithm": result["input"]["algorithm"],
            "frame_count": result["input"]["frame_count"],

            "total_references": result["summary"]["total_references"],
            "total_faults": result["summary"]["total_faults"],
            "total_hits": result["summary"]["total_hits"],
            "fault_rate": result["summary"]["fault_rate"],
            "hit_rate": result["summary"]["hit_rate"]
        }

        for key in fields:
            if key in step:
                value = step[key]

                if isinstance(value, (dict, list)):
                    value = json.dumps(
                        value,
                        ensure_ascii=False
                    )

                row[key] = value

        writer.writerow(row)

    # UTF-8 BOM improves compatibility with Excel.
    return "\ufeff" + buffer.getvalue()
